## Problem Statement

Generating 3D terrain models from elevation data currently requires expertise in GIS software, Python scripting, or using the TouchTerrain web app (which is optimized for 3D printing and includes many unnecessary features). There is no modern, minimal web application that lets a user select a geographic area on a map and directly download a high-resolution 3D terrain model (STL or GLB) with vertical exaggeration.

## Solution

Build a modern web application using Next.js that lets users visually select a geographic area on an interactive map, configure terrain generation parameters (resolution, vertical exaggeration, output format), and download a 3D mesh file. The backend handles fetching DEM data from Google Earth Engine (JAXA ALOS AW3D30 V4_1 only), processing the elevation raster into a triangle mesh (with NaN handling, walls, and bottom face), and exporting to either binary STL (plain geometry) or GLB (with elevation-based vertex colors and computed normals). No intermediate TIFF/PNG files are produced — the raster stays in memory throughout the pipeline.

## User Stories

1. As a user, I want to select a geographic area on an interactive map so that I can define the terrain region I want to model
2. As a user, I want to draw a bounding box on the map by clicking and dragging so that I can quickly define my area of interest
3. As a user, I want to manually enter coordinates (lat/lon) for the bounding box so that I can specify precise boundaries
4. As a user, I want to adjust the horizontal resolution (cell size in meters) so that I can control the detail level of the output mesh
5. As a user, I want to set vertical exaggeration (z-scale) via a slider so that I can make subtle terrain features more visible
6. As a user, I want to set vertical exaggeration via a number input so that I can enter a precise z-scale value
7. As a user, I want to use an auto z-scale mode that sets a target model height so that I don't have to manually calculate the right exaggeration
8. As a user, I want to choose between binary STL and GLB output formats so that I can get the format appropriate for my use case
9. As a user, I want to preview the generated terrain model in 3D in my browser so that I can verify it looks correct before downloading
10. As a user, I want to rotate, pan, and zoom the 3D preview so that I can inspect the terrain from all angles
11. As a user, I want to see elevation-based coloring on the 3D preview (matching the GLB output) so that I can visually understand the elevation distribution
12. As a user, I want to download the generated STL or GLB file so that I can use it in other applications
13. As a user, I want to see the estimated mesh size (vertex/face count, file size) before generating so that I can adjust parameters if it's too large
14. As a user, I want to be warned if the selected area and resolution would produce a mesh exceeding the size limit so that I can reduce the area or lower resolution
15. As a user, I want to see progress during terrain generation so that I know the system is working
16. As a user, I want the generated mesh to have side walls and a bottom face so that it's a watertight solid suitable for 3D printing and rendering
17. As a user, I want NaN/nodata cells (ocean, gaps) to be properly handled with holes in the mesh and border walls so that the mesh is manifold
18. As a user, I want the GLB export to include vertex colors representing elevation so that the model is visually informative without external texturing
19. As a user, I want the GLB export to include computed vertex normals so that the terrain renders smoothly in 3D viewers
20. As a user, I want the STL export to contain plain geometry (vertices and faces only) so that it's compatible with slicers and 3D printing software
21. As a user, I want terrain data to be fetched from JAXA ALOS AW3D30 (30m global DEM) so that I get consistent, global elevation coverage
22. As a user, I want areas larger than the GEE single-request limit to be automatically split and stitched so that I can generate terrain for larger regions seamlessly
23. As a user, I want to regenerate with different parameters without re-entering coordinates so that I can iterate quickly
24. As a user, I want to quickly reset all parameters to defaults so that I can start over easily
25. As a user, I want the generated model coordinates to use real-world units (meters) so that the model dimensions are accurate

## Implementation Decisions

### Technology Stack
- **Frontend:** Next.js 16 (App Router), React 19, shadcn/ui, Tailwind CSS, Leaflet for map, Three.js for 3D preview
- **Backend:** Next.js server actions and API routes, running in Node.js
- **Earth Engine:** Official Google Earth Engine JavaScript API (`@google/earthengine` npm package)
- **Mesh generation:** Custom TypeScript implementation referencing TouchTerrain's `grid_tesselate.py` algorithm
- **GLB export:** `@gltf-transform/core` or manual glTF binary writer
- **STL export:** Custom binary STL writer
- **GEE Authentication:** Server-side service account, credentials stored as environment variable (`GOOGLE_EE_KEY`)

### Modules

1. **GEE Data Fetcher** — Server module that authenticates with Google Earth Engine, constructs the data request for JAXA ALOS AW3D30 V4_1, handles the 10 megapixel download limit by auto-splitting large areas into multiple requests and stitching the results into a single contiguous Float64Array.

2. **Elevation Raster Processor** — Processes the raw raster data: handles nodata/NaN values, applies fillHoles and clean_up_diags algorithms (ported from TouchTerrain), applies the z-scale vertical exaggeration, computes a base thickness for the bottom face.

3. **Mesh Generator** — Converts the processed elevation grid into a triangle mesh. Creates top surface (2 triangles per cell, skipping NaN cells), bottom face (flat plane), and side walls around the perimeter and around NaN holes. Computes vertex normals for GLB output. References TouchTerrain's `grid_tesselate.py` algorithm but reimplemented in TypeScript.

4. **GLB Exporter** — Serializes the generated mesh into glTF binary format with: mesh geometry, computed vertex normals, elevation-based vertex colors (using a color ramp), and a single PBR material. Outputs a downloadable .glb file.

5. **STL Exporter** — Serializes the generated mesh into binary STL format. Plain geometry only (vertices and face normals). Outputs a downloadable .stl file.

6. **Coordinate System Utility** — Handles WGS84 lat/lon to UTM meter conversion for creating the mesh's X/Y grid. Computes arc-degree-to-meter conversions at a given latitude. Determines the appropriate UTM zone from the bounding box center.

7. **Map UI Component** — Leaflet-based interactive map where users draw a bounding box or enter coordinates manually. Displays the selected area as a rectangle overlay. Shows coordinate fields that sync bidirectionally with the map selection.

8. **Parameter Controls Component** — UI panel for: cell size (meters per pixel, default 30), z-scale (slider 1-10x, number input, auto mode with target height), output format (STL/GLB toggle), estimated stats display (vertices, faces, file size).

9. **3D Preview Component** — Three.js-based viewer that loads and renders the generated GLB model. Supports orbit controls (rotate, pan, zoom). Shows vertex colors. Displays model dimensions.

10. **Generation Pipeline Orchestration** — Server action that coordinates: validate parameters → fetch from GEE → process raster → generate mesh → compute normals (if GLB) → compute vertex colors (if GLB) → serialize to format → return to client. Provides progress updates via streaming or polling.

### Data Flow
```
User selects area on Leaflet map → parameters submitted via server action
  → GEE Data Fetcher authenticates & requests elevation data
  → (if area > 10 megapixels: split into tiles, fetch each, stitch)
  → Elevation Raster Processor applies NaN handling, z-scale
  → Mesh Generator creates triangle mesh (top + bottom + walls)
  → [if GLB] compute normals + vertex colors → GLB Exporter
  → [if STL] STL Exporter
  → Return file to client
  → 3D Preview Component renders result
  → Download link provided
```

### GEE Request Auto-Splitting
- Estimate cell count from bbox dimensions and requested cell size
- If exceeding ~10 million cells, split the bounding box into a grid of sub-regions
- Fetch each sub-region independently
- Stitch the resulting elevation arrays into a single contiguous array
- This should be transparent to the user

### Z-Scale (Vertical Exaggeration)
- Manual mode: user-specified multiplier applied to all elevation values
- Auto mode: compute z_scale such that (max_elevation - min_elevation) * z_scale = target_model_height (default 100mm). Target height adjustable via number input.
- Elevation is converted from meters to model units after z-scale is applied

### Mesh Size Limit
- Hard limit of approximately 5000×5000 cells (25 million cells)
- Show estimated vertex/face count and file size estimate before generation
- Warn and prevent generation if limits exceeded

### NaN Handling
- NaN/nodata cells are skipped (no top surface triangles)
- Border walls are generated around any NaN region perimeter
- Diagonal cleanup removes non-manifold 2×2 diagonal patterns
- fillHoles iteratively fills small NaN regions using neighbor averaging

### Coordinate System
- Input: WGS84 lat/lon bounding box
- Processing: convert to UTM (meters) for mesh X/Y coordinates
- Output model: centered at origin, dimensions in meters
- UTM zone determined from center of bounding box

## Testing Decisions

### What makes a good test
Tests should verify external behavior (given inputs, produce expected outputs) without coupling to implementation details. For the mesh generator, this means testing geometric properties (watertightness, correct vertex/face counts, bounding box dimensions) rather than specific vertex ordering.

### Modules to test

1. **Mesh Generator** — Most critical module. Test that:
   - A flat 3×3 elevation grid produces the correct number of triangles
   - NaN cells are skipped and border walls are generated
   - The mesh is watertight (Euler characteristic of a closed mesh)
   - Z-scale correctly exaggerates the vertical dimension
   - The bottom face exists and is at the correct elevation
   - Side walls are generated along the perimeter

2. **Elevation Raster Processor** — Test that:
   - NaN handling correctly identifies and processes nodata values
   - fillHoles fills small gaps correctly
   - clean_up_diags removes non-manifold diagonal patterns
   - Z-scale is applied correctly

3. **GLB Exporter** — Test that:
   - Output is a valid GLB binary (correct header, chunk structure)
   - Vertex count, face count, and normals are consistent
   - Vertex colors are present and mapped correctly

4. **STL Exporter** — Test that:
   - Output is a valid binary STL (correct header, face count)
   - Triangle count matches the mesh

5. **Coordinate System Utility** — Test that:
   - Lat/lon to UTM conversion produces correct meter coordinates
   - UTM zone selection is correct for various latitudes
   - Arc-degree-to-meter calculation is accurate

6. **GEE Data Fetcher** — Integration tests with mocked GEE responses:
   - Small area is fetched in a single request
   - Large area is auto-split and stitched correctly
   - Authentication and error handling

### Prior art
- TouchTerrain's test suite (`test/test_TouchTerrain_standalone.py`) provides the conceptual model — test with known elevation arrays and verify output mesh properties
- Binary STL format is well-documented and straightforward to validate structurally
- GLB/glTF 2.0 specification provides clear validation criteria

## Out of Scope

- Multiple DEM data sources (only JAXA ALOS AW3D30 V4_1)
- Polygon/KML-based area selection (bounding box only)
- GPX path overlay on terrain
- Bottom image relief (embossing images on the underside)
- Offset masks
- Multi-tile 3D printing output (tile splitting for print beds)
- ASCII STL format (binary only)
- OBJ format export
- GeoTIFF export
- PNG/histogram output
- User authentication / multi-user support
- Production deployment / rate limiting / CDN
- Satellite texture overlay on GLB models
- KML/KMZ polygon import
- Coastline-specific handling (ignore_leq, lower_leq parameters)
- Square root elevation scaling
- Bottom elevation raster (separate bottom surface)
- Server-side caching of terrain data
- Real-time collaboration

## Further Notes

- The mesh generation algorithm in TypeScript should reference TouchTerrain's `grid_tesselate.py` for the quad-to-triangle conversion, NaN border handling, and diagonal cleanup logic. Since we are reimplementing (not copying) the algorithm and the approach is standard grid tessellation, this should not create GPL licensing concerns. The original TouchTerrain source has mixed license headers (GPL in files, MIT in setup.py).
- The `@google/earthengine` npm package provides the EE API in JavaScript, including `ee.Image.getDownloadUrl()`. This is the same API surface that TouchTerrain's Python code uses, making the request construction directly translatable.
- For the GLB exporter, `@gltf-transform/core` is a well-maintained library for creating and manipulating glTF assets in JavaScript. It handles the binary chunk encoding, buffer management, and accessor creation. Alternatively, a manual writer is feasible since our mesh structure is simple (single primitive, single material).
- The 3D preview can use `three` and `@react-three/fiber` / `@react-three/drei` for a React-integrated Three.js experience with orbit controls.
- Memory consideration: a 5000×5000 grid produces 25M cells which could mean ~100M+ triangles (top + bottom + walls). The practical limit for browser generation may be much lower. We should start with a conservative limit and potentially increase it later. Consider streaming the mesh generation to avoid holding everything in memory at once.