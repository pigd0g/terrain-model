TouchTerrain — Modern minimal reference mapping

Goal
- Produce a concise developer-facing map of useful code from TouchTerrain_for_CAGEO that can be reused to build a modern, minimal tool that:
  - Uses only the JAXA_AW3D30_V4_1 Earth Engine dataset
  - Produces a high-resolution 3D mesh (STL or GLB) as the final artifact
  - Supports vertical exaggeration (Z-scale)
  - Does NOT emit intermediate TIFF/PNG artefacts (keep raster in-memory)

Where I looked (key files)
- touchterrain/common/TouchTerrainEarthEngine.py
  - get_zipped_tiles(...) — full EE download → raster → processing pipeline. Key responsibilities: build EE request, getDownloadUrl(), download zip, extract .tif, make numpy array, resample, z-scale logic, tile splitting, tile_info dict creation.
- touchterrain/common/grid_tesselate.py
  - class grid(...) — builds cell data structure and converts top/bottom numpy arrays into triangle meshes. Implements vertex indexing, quad → triangles, walls, normals, and file emission functions (make_STLfile_buffer, make_OBJfile_buffer).
- touchterrain/common/utils.py
  - helper utilities: resampleDEM (in EarthEngine file too), dilate_array, fillHoles, clean_up_diags, k3d rendering helpers (can be dropped), minor IO helpers.
- touchterrain/common/Coordinate_system_conv.py
  - arcDegr_in_meter(), LatLon_to_UTM(), UTM_zone_to_EPSG_code — used for projection decisions.
- touchterrain/TouchTerrain_standalone.py
  - CLI wrapper demonstrating how args flow into get_zipped_tiles and how to run end-to-end.

What is reusable as-is (good candidates)
- Mesh generation logic in grid_tesselate.grid
  - The core triangulation and handling of border walls, normals and vertex deduplication are mature and directly reusable. For a minimal tool that only outputs a single mesh, many of the "tile/print" edge cases can be simplified, but the cell→quad→triangle logic is valuable reference code.
- Handling NaNs, hole-filling and diagonal-cleanup in utils.py
  - These functions are robust and help avoid non-manifold geometry.
- Z-scale handling / vertical exaggeration math in TouchTerrainEarthEngine.py
  - The code that converts elevation (m) → model units and applies z_scale is correct and should be reused (or simplified) to implement vertical exaggeration.
- EE request construction (region, crs, scale) — from get_zipped_tiles
  - The request_dict and clipping logic, plus use of image.resample("bilinear") is useful.

What to drop or simplify for a minimal modern tool
- UI/print-specific parameters and tile tiling: tilewidth, basethickness, bottom_image, GPX overlays, bottom elevation raster handling — remove these to keep minimal.
- Writing geotiff and plotting PNGs/histograms. Replace disk-based workflow with in-memory raster handling (rasterio MemoryFile or GDAL /vsimem) and skip plot_DEM_histogram.
- Zip packaging and k3d HTML output.
- Extensive multi-tile stitching if only single contiguous high-res mesh is required; support tiling only as necessary for memory limits.

Design for the modern minimal pipeline (recommended)
1. Input: bounding box (bllat,bllon,trlat,trlon) OR polygon + desired horizontal resolution (meters per pixel) OR desired output width in meters + pixels-per-meter
2. EE fetch: use earthengine-api
   - image = ee.Image('JAXA/ALOS/AW3D30/V4_1').select('elevation').resample('bilinear')
   - clip if polygon provided
   - request: image.getDownloadUrl({'scale': <cell_size_m>, 'region': geojson, 'crs': target_crs})
   - Fetch URL (requests), obtain zip bytes
   - Read contained .tif into memory via rasterio.io.MemoryFile or GDAL vsimem (do NOT write to disk)
3. Numpy raster: read band into np.float64, set nodata -> np.nan, apply mask thresholds as needed
4. (Optional) Resample to requested output resolution using scipy / PIL (resampleDEM) — but prefer rasterio.warp.reproject when preserving geotransform
5. Apply vertical exaggeration: elevations *= z_scale (applied after converting to model vertical units)
6. Mesh generation: simplified grid tessellation
   - Create vertex grid: X,Y coordinates computed from cell size and desired model scale; Z from elevation array (after z_scale). If using geo coords, convert to meters (UTM) via pyproj.
   - Build faces: for each cell (i,j) produce two triangles (i.e. indices into vertex grid). Skip cells where central value is NaN to create holes.
   - Optionally generate walls (vertical sides) if a watertight mesh is required — reuse small portions of grid_tesselate code for walls.
7. Export:
   - For STL: write binary STL using struct or use trimesh.Trimesh(vertices, faces).export(file_obj, file_type='stl')
   - For GLB (glTF binary): use trimesh to export to 'glb' which bundles geometry and optionally material, or use pygltflib for full control.
8. Output: single file (STL or GLB) written to disk or returned as bytes (no TIFF/PNG intermediary).

Memory / performance considerations
- JAXA AW3D30 is 30m native resolution — a large bounding box -> big arrays. For very high-resolution output, tile and stream: process tiles, create meshes and merge with trimesh.util.concatenate (or write chunked glb). Avoid creating the whole mesh in RAM for very large areas.
- Use numpy memory maps or chunked processing when array sizes exceed available RAM.

Minimal implementation notes and sample snippets
- Earth Engine fetch (core snippet)

```python
import ee
import requests
from zipfile import ZipFile
from io import BytesIO
import rasterio

ee.Initialize()
img = ee.Image('JAXA/ALOS/AW3D30/V4_1').select('elevation').resample('bilinear')
request = img.getDownloadUrl({'scale': cell_size_m, 'region': polygon_geojson, 'crs': crs_str})
resp = requests.get(request, timeout=60)
zf = ZipFile(BytesIO(resp.content))
# find the .tif in zf.namelist()
with rasterio.open(BytesIO(zf.read(tifname))) as src:
    arr = src.read(1).astype('float64')
    nodata = src.nodata
    if nodata is not None:
        arr = np.where(np.isclose(arr, nodata), np.nan, arr)
    transform = src.transform
    crs = src.crs
```

- Mesh from numpy heights (concept)

```python
import numpy as np
import trimesh

h = arr  # 2D numpy of elevations (meters)
# Create XY grid in meters using transform or desired spacing
ny, nx = h.shape
xs = np.arange(nx) * cell_size_m
ys = np.arange(ny) * cell_size_m
xx, yy = np.meshgrid(xs, ys)
# flatten
verts = np.column_stack([xx.ravel(), yy.ravel(), (h * z_scale).ravel()])
# create faces (two triangles per cell)
faces = []
for j in range(ny-1):
    for i in range(nx-1):
        v0 = j*nx + i
        v1 = v0 + 1
        v2 = v0 + nx
        v3 = v2 + 1
        # skip if center is nan
        if np.isnan(h[j+1, i+1]):
            continue
        faces.append([v0, v2, v1])
        faces.append([v1, v2, v3])
faces = np.array(faces)
mesh = trimesh.Trimesh(vertices=verts, faces=faces, process=False)
# export
mesh.export('model.glb')
```

- Export choices
  - STL (binary): simple, widely supported, no materials. Use trimesh or numpy+struct.
  - GLB: better for interactive viewers and WebGL; use trimesh to export glb (includes normals). GLB supports scene transforms to encode vertical exaggeration if you prefer not to bake it into vertex Zs.

Mapping to repo code (exact places to inspect / reuse)
- EE download + raster → numpy: touchterrain/common/TouchTerrainEarthEngine.py
  - Lines: get_zipped_tiles (starts ~line with def get_zipped_tiles), request_dict, image.getDownloadUrl, zip handling, reading band.ReadAsArray(), conversion to numpy float64.
- Mesh building: touchterrain/common/grid_tesselate.py
  - class grid, create_cells(), make_STLfile_buffer(), vertex/quad/cell logic
- Utilities: touchterrain/common/utils.py
  - fillHoles(), dilate_array(), clean_up_diags(), resampleDEM() (resampling lives also in TouchTerrainEarthEngine.py)
- Coordinate maths: touchterrain/common/Coordinate_system_conv.py

Implementation plan (minimal, iterative)
1. Prototype: small script that fetches a modest bbox from JAXA AW3D30, reads raster into numpy, converts to a trimesh and exports to glb. Keep z_scale param.
2. Replace raster bytes → rasterio.MemoryFile approach to avoid disk writes. Validate geotransform.
3. Improve mesh: skip NaNs, add option for walls (optional), add vertex deduplication only if memory critical.
4. Add CLI: args for bbox/polygon, cell_size_m or target width, z_scale, output format (stl/glb).
5. Add tiling/streaming if target coverage or resolution would exceed safe memory.

Dependencies suggested
- earthengine-api
- requests
- rasterio (for MemoryFile) or GDAL (if you prefer GDAL in-memory /vsimem)
- numpy
- trimesh (export to glb/stl)
- pyproj (if converting lat/lon → UTM)
- optional: pygltflib if you need low-level glTF control

Licensing notes
- Source files contain mixed license headers (GPL in many sources, setup.py mentions MIT). If you re-use code directly, respect the GPL notice in files (GPL v3). If you only reference algorithmic ideas and reimplement, you may choose a different license.

Deliverable
- This developer map saved to: ~/Downloads/Obsidian/shared/TouchTerrain-Modern-Map.md

If you want, I can:
- Generate the small prototype script (fetch + numpy → trimesh → glb) and drop it in projects/TouchTerrain_for_CAGEO/ or a new repo folder
- Implement a memory-safe tiled exporter that produces a single merged GLB

Which would you prefer next: prototype script now, or just the mapping saved (done)?
