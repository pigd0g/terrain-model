# TouchTerrain — Deep Research Report

> **Comprehensive discovery and analysis of the TouchTerrain project**
> Repository: [ChHarding/TouchTerrain_for_CAGEO](https://github.com/ChHarding/TouchTerrain_for_CAGEO)
> Version: 3.7.0 (setup.py) / 3.6 (README)
> License: MIT (setup.py) / GPL (source headers)
> Date: 2026-04-17

---

## 1. What is TouchTerrain?

**TouchTerrain** is an open-source Python application that converts digital elevation model (DEM) data into 3D-printable terrain model files (STL or OBJ format). It bridges the gap between raw geospatial elevation data and physical 3D models, enabling anyone — from geoscientists to hobbyists — to select a geographic area and produce a mesh file ready for 3D printing or CNC carving.

**Problem it solves:** Before TouchTerrain, converting terrain elevation data into a 3D-printable file required expertise in GIS software, mesh generation, and 3D printing parameters. TouchTerrain automates the entire pipeline: DEM acquisition → projection → resampling → mesh generation → tiling → STL/OBJ output.

**Origin:** Developed by **Chris Harding** (Iowa State University, Department of Geological & Atmospheric Sciences) and **Franek Hasiuk** (Sandia National Laboratories). The project has been continuously developed since 2016 with 1,093 commits from ~10 contributors (predominantly Harding).

**Published papers:**
- Harding, C., & Hasiuk, F. (2021). *TouchTerrain — 3D Printable Terrain Models.* International Journal of Geo-Information, 10(3), 108. [DOI: 10.3390/ijgi10030108](https://doi.org/10.3390/ijgi10030108)
- Harding, C., & Hasiuk, F. (2017). *TouchTerrain: A simple web-tool for creating 3D-printable topographic models.* Computers & Geosciences, 109, 25–31. [DOI: 10.1016/j.cageo.2017.07.005](https://doi.org/10.1016/j.cageo.2017.07.005)

**Live web app:** [http://touchterrain.org](http://touchterrain.org) / [http://touchterrain.geol.iastate.edu](http://touchterrain.geol.iastate.edu)

---

## 2. Architecture & Tech Stack

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        User Interface Layer                          │
│  ┌─────────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │   Web App (Flask)    │  │ Jupyter Notebook │  │  Standalone   │  │
│  │   index.html + JS    │  │  (geemap-based)  │  │    .py + JSON │  │
│  └──────────┬──────────┘  └────────┬─────────┘  └──────┬───────┘  │
│             │                       │                    │          │
│             └───────────┬───────────┴────────────────────┘          │
│                         │                                           │
│              ┌──────────▼──────────┐                               │
│              │   Common Processing   │                               │
│              │   (touchterrain/)     │                               │
│              │                       │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ TouchTerrainEE.py│ │  ← Core engine               │
│              │  │ (DEM fetch +     │ │                               │
│              │  │  orchestration)  │ │                               │
│              │  └──────────────────┘ │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ grid_tesselate.py│ │  ← Mesh generation           │
│              │  └──────────────────┘ │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ TouchTerrainGPX  │ │  ← GPX path overlay           │
│              │  └──────────────────┘ │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │    utils.py      │ │  ← Utilities                 │
│              │  └──────────────────┘ │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ Coord_sys_conv   │ │  ← Projection utilities      │
│              │  └──────────────────┘ │                               │
│              └──────────┬───────────┘                               │
│                         │                                           │
│              ┌──────────▼──────────┐                               │
│              │  External Data Sources│                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ Google Earth     │ │                               │
│              │  │ Engine (GEE)     │ │  ← Online DEM data           │
│              │  └──────────────────┘ │                               │
│              │  ┌──────────────────┐ │                               │
│              │  │ Local GeoTIFF    │ │  ← Offline DEM data           │
│              │  └──────────────────┘ │                               │
│              └──────────────────────┘                               │
│                                                                    │
│              ┌──────────────────────┐                               │
│              │      Output Layer     │                               │
│              │  STLb / STLa / OBJ /  │                               │
│              │  GeoTIFF → ZIP file   │                               │
│              └──────────────────────┘                               │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 Technology Stack

| Layer | Technology |
|-------|-----------|
| **Language** | Python 3.8+ |
| **Web Framework** | Flask + Gunicorn (server mode) |
| **DEM Data Source** | Google Earth Engine (via `earthengine-api`), or local raster files via GDAL |
| **Mesh Generation** | Custom (`grid_tesselate.py` — hand-rolled triangle mesh from raster) |
| **Geospatial Processing** | GDAL/OSR (projection, raster I/O), `osgeo` |
| **Coordinate Transforms** | Custom (`Coordinate_system_conv.py` — WGS84 ↔ UTM) |
| **Image Processing** | PIL/Pillow (resampling), imageio, matplotlib (plots) |
| **3D Visualization** | k3d (Jupyter preview), Three.js (web preview) |
| **GPX Processing** | Custom Bresenham's line algorithm (`TouchTerrainGPX.py`) |
| **KML Processing** | `kml2geojson`, `defusedxml` |
| **Raster Math** | NumPy, SciPy (`ndimage` for dilation, hole filling) |
| **Deployment** | Docker (separate repo: `TouchTerrain_jupyter_docker`) |
| **Notebook Integration** | Google Colab, Jupyter, Binder |

### 2.3 Project Structure

```
TouchTerrain_for_CAGEO/
├── TouchTerrain_standalone.py          # CLI entry point (JSON config or inline args)
├── TouchTerrain_standalone_jupyter_notebook.ipynb
├── TouchTerrain_jupyter_for_starters.ipynb
├── TouchTerrain_jupyter_starters_colab.ipynb
├── TouchTerrain_jupyter_starters_binder.ipynb
├── setup.py                             # pip-installable package
├── requirements.txt                     # Dependency list
├── ReadMe.md                            # Main documentation
├── NEWS.md                              # Changelog (2016–2023)
├── EarthEngine_authentication_guide.md
├── stuff/                               # Example files (JSON config, GPX, TIF, KML, images)
├── test/                                # Unit tests
│   ├── test_TouchTerrain_standalone.py
│   ├── test_TouchTerrainGPX.py
│   ├── TouchTerrain_test_matrix.csv
│   ├── SheepMtn.tif
│   └── bottom_image_test.png
├── tmp/                                 # Runtime temp directory
└── touchterrain/
    ├── __init__.py
    ├── common/                          # Core modules (shared by standalone + server)
    │   ├── __init__.py
    │   ├── config.py                    # GEE credentials & project config
    │   ├── TouchTerrainEarthEngine.py    # Main orchestration engine
    │   ├── grid_tesselate.py            # Raster → triangle mesh conversion
    │   ├── TouchTerrainGPX.py           # GPX path overlay on DEM
    │   ├── Coordinate_system_conv.py     # Lat/Lon ↔ UTM conversion
    │   ├── calculate_ticks.py           # Nice axis ticks for elevation plots
    │   ├── utils.py                     # Utility functions (fillHoles, clean_up_diags, dilate_array, plots)
    │   └── vectors.py                   # 3D vector/point math (MIT licensed, from allelos/vectors)
    └── server/                          # Flask web application
        ├── __init__.py
        ├── TouchTerrain_app.py          # Flask routes & server logic
        ├── config.py                    # Server-specific config (cores, limits, paths)
        ├── gunicorn_settings.py         # Gunicorn WSGI settings
        ├── Run_TouchTerrain_debug_server_app.py
        ├── templates/
        │   ├── index.html               # Main UI (Bootstrap 4, Google Maps, parameter forms)
        │   ├── preview.html              # STL 3D preview page (Three.js)
        │   └── touchterrain.js           # Client-side JavaScript
        ├── static/                       # CSS, JS (Three.js, OrbitControls, STL viewer), images
        ├── downloads/                    # Served ZIP files (auto-cleaned)
        ├── previews/                     # Extracted STL files for 3D preview
        └── tmp/                          # Server temp directory
```

**Lines of code:** ~6,477 lines of Python across the project (excluding JS/HTML templates).

---

## 3. Key Features and Capabilities

### 3.1 DEM Data Sources

TouchTerrain supports both online and offline elevation data:

| Source | Resolution | Coverage | GEE Catalog Name |
|--------|-----------|----------|------------------|
| USGS 3DEP | ~10 m | Continental USA | `USGS/3DEP/10m` |
| JAXA ALOS AW3D30 | ~30 m | Global (with holes) | `JAXA/ALOS/AW3D30/V3_2` |
| USGS SRTMGL1 | ~30 m | Global (not far north) | `USGS/SRTMGL1_003` |
| MERIT DEM | ~90 m | Global (better low-relief) | `MERIT/DEM/v1_0_3` |
| USGS GMTED2010 | ~230 m | Global | `USGS/GMTED2010` |
| GTOPO30 | ~1000 m | Global | `USGS/GTOPO30` |
| CryoSat-2 Antarctica | ~1000 m | Antarctica only | `CPOM/CryoSat2/ANTARCTICA_DEM` |
| ETOPO1 (with bathymetry) | ~2000 m | Global | `NOAA/NGDC/ETOPO1` |
| NRCan CDEM | ~20 m | Canada | `NRCan/CDEM` |
| GA Australia 5M | ~5 m | Australia | `AU/GA/AUSTRALIA_5M_DEM` |

Plus **any local raster** via `importedDEM` (GeoTIFF, etc.) — any format GDAL can read.

### 3.2 Output Formats

- **STLb** (binary STL) — primary/recommended format
- **STLa** (ASCII STL)
- **OBJ** (Wavefront)
- **GeoTIFF** — export only the projected DEM raster without mesh generation

### 3.3 Processing Features

| Feature                      | Description                                                                                                     |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Automatic UTM projection** | DEM data is automatically projected into the appropriate UTM zone (or polar stereographic for Arctic/Antarctic) |
| **Custom projection**        | Override with any EPSG code supported by Earth Engine                                                           |
| **Adaptive resampling**      | Raster resolution is recalculated based on print resolution and tile width                                      |
| **Multi-tile output**        | Split large models into tiles that fit a printer bed                                                            |
| **Single-tile extraction**   | Process only one tile at a time (`only` parameter) to work around server limits                                 |
| **Vertical exaggeration**    | `zscale` parameter (negative values → auto-scale to target height)                                              |
| **Base thickness**           | Add material below the lowest elevation point for structural integrity                                          |
| **Coastline handling**       | `ignore_leq` removes offshore cells; `lower_leq` depresses near-sea-level cells                                 |
| **Polygon masking**          | KML/GeoJSON polygons clip the model to arbitrary shapes (no rectangular boundary required)                      |
| **GPX path overlay**         | Drape GPS tracks onto the terrain as raised/lowered ridges                                                      |
| **Offset masks**             | Apply raster masks that lower specific regions (e.g., parking lots on a campus model)                           |
| **Bottom image relief**      | Emboss a greyscale image onto the bottom of the model                                                           |
| **Hole filling**             | Iterative filling of NaN cells in DEM rasters using `scipy.ndimage`                                             |
| **Diagonal cleanup**         | Remove non-manifold 2×2 diagonal patterns (`clean_diags`)                                                       |
| **Smooth borders**           | Border optimization for polygon-masked models                                                                   |
| **No-bottom mode**           | Omit bottom triangles for ~50% smaller files (still printable with most slicers)                                |
| **No-normals mode**          | Skip normal calculation (faster; slicers recalculate anyway)                                                    |
| **Geo-coordinate output**    | Export STL with real UTM or centered coordinates (for GIS import)                                               |
| **Square root scaling**      | Apply `sqrt()` to elevation for wide-range terrain                                                              |
| **Bottom elevation raster**  | Specify a separate bottom surface (for through-water models)                                                    |
| **K3D preview**              | Generate HTML with interactive 3D preview (Jupyter/standalone)                                                  |

---

## 4. How It Works — Data Flow

### 4.1 End-to-End Pipeline

```
User Input (lat/lon bounds or local file, print parameters)
        │
        ▼
┌─── DEM Acquisition ───┐
│  GEE (online) or GDAL  │──→ Downloads GeoTIFF to temp folder
│  (local raster file)   │
└────────────────────────┘
        │
        ▼
┌─── Projection & Resampling ───┐
│  • Auto UTM zone selection     │
│  • Polar stereo for poles      │
│  • Bilinear resampling via PIL │
│  • Print resolution ↔ cell size│
└────────────────────────────────┘
        │
        ▼
┌─── Preprocessing ───┐
│  • NaN handling      │
│  • ignore_leq        │
│  • lower_leq          │
│  • fill_holes         │
│  • clean_diags        │
│  • GPX path draping   │
│  • Offset mask apply  │
│  • Polygon clipping   │
│  • Bottom image prep  │
│  • Elevation plot     │
└──────────────────────┘
        │
        ▼
┌─── Tiling ───┐
│  • Crop to tile multiples │
│  • Split into NxM tiles   │
│  • Edge pad each tile (+1)│
└───────────────────────────┘
        │
        ▼
┌─── Per-Tile: Mesh Generation ────────────────────────┐
│  grid_tesselate.py → grid class                        │
│  1. Convert elevation → mm (scale + zscale + base)    │
│  2. Create cell structure from raster                 │
│  3. For each cell: top quad, bottom quad, wall quads  │
│  4. NaN handling: border detection, interpolation     │
│  5. Smooth borders: convert to tri-cells where needed │
│  6. Write triangles to buffer/temp file               │
│     - STLb: binary packed struct                       │
│     - STLa: ASCII facet format                        │
│     - OBJ: vertex index dict + face indices           │
│  7. Large models: write to temp file every 10k tris   │
└──────────────────────────────────────────────────────┘
        │
        ▼
┌─── Assembly ───┐
│  • Concatenate tile buffers/files   │
│  • Add GeoTIFF of source raster     │
│  • Add DEM elevation plot PNG       │
│  • Add processing log file          │
│  • Package into ZIP file            │
└─────────────────────────────────────┘
        │
        ▼
    Output: terrain.zip
    ├── terrain_tile_1_1.stl
    ├── terrain_tile_1_2.stl  (if multi-tile)
    ├── terrain_dem.tif
    ├── terrain_DEMandHistogram.png
    └── logfile.txt
```

### 4.2 Key Processing Details

**Resampling:** The user specifies a print resolution (typically the 3D printer nozzle diameter, e.g., 0.4 mm). The system calculates the real-world cell size needed from the tile width, number of cells, and projection, then uses PIL's bilinear interpolation to downsample (or upsample) the DEM raster to match.

**Mesh generation (`grid_tesselate.py`):** The core algorithm:
1. Each raster cell becomes a `cell` object with a top quad, optional bottom quad, and wall quads at boundaries
2. NaN cells (masked/offshore) are set to `None` — they're skipped entirely, creating "holes" in the mesh
3. Border cells adjacent to NaN regions get wall quads to create proper vertical faces
4. Smooth border optimization converts corner cells adjacent to NaN borders into triangular cells (tri-cells) to avoid staircase artifacts
5. For simple rectangular models without NaN, the bottom is just 2 triangles (optimized since v3.5.1)
6. Triangle vertices are written to an `io.BytesIO` buffer or temp file, with periodic disk flushes for large models

**Coordinate system:** The `Coordinate_system_conv.py` module handles WGS84 → UTM conversion using the formula-based approach (not PROJ library), calculating arc-degree lengths at a given latitude for distance estimation.

---

## 5. Dependencies and Requirements

### 5.1 Core Dependencies (from setup.py)

```
Pillow>=6.0.0              # Image resampling
google-api-python-client>=2.6
earthengine-api>=0.1.232   # Google Earth Engine access
oauth2client>=4.1.3         # GEE authentication
numpy>=1.17                 # Core array math
scipy>=1.2                  # Hole filling (ndimage)
kml2geojson>=4.0.2          # KML polygon parsing
geojson>=2.5                # GeoJSON handling
defusedxml>=0.6             # Safe XML parsing for KML
six>=1.15.0
imageio>=2.36.0             # Save tile images
k3d>=2.16.1                 # Jupyter 3D preview
httplib2>=0.22.0
matplotlib>=3.9.2           # Elevation histograms
GDAL>=3.2.1                 # GeoTIFF I/O & projections (tricky to install!)
```

### 5.2 Server Dependencies (extras)

```
gunicorn>=20.0.4            # Production WSGI server
Flask>=1.0.2                # Web framework
```

### 5.3 Authentication

For online DEM access via Google Earth Engine, a service account is required:
- Account: `earthengine@touchterrain.iam.gserviceaccount.com`
- Project: `touchterrainstandalone2022`
- Auth: JSON key file at `~/earthengine/.config/.private-key.json`
- Can be overridden via env vars: `TOUCHTERRAIN_EE_ACCOUNT`, `TOUCHTERRAIN_EE_SA_CREDS`, `TOUCHTERRAIN_EE_PROJECT`

For local raster files, no GEE authentication is needed.

### 5.4 Installation Difficulty

The project acknowledges that GDAL installation can be "non-trivial," especially on Windows. The recommended approach is:
1. **Docker** (`TouchTerrain_jupyter_docker` repo)
2. **Google Colab** (easiest, no local install)
3. **Binder** (free but slow and unreliable)
4. **pip install .** (requires working GDAL)

---

## 6. Target Users and Use Cases

### 6.1 Primary Users

| User Type | Use Case |
|-----------|----------|
| **Geoscience educators** | Create tactile terrain models for teaching geology, geomorphology, hydrology |
| **Geoscientists** | Produce physical models of field sites for analysis and communication |
| **3D printing enthusiasts** | Generate landscape models of favorite places |
| **CNC machinists** | Create terrain models for CNC carving |
| **Accessibility advocates** | Produce tactile maps for visually impaired users |
| **Urban planners** | Model terrain for site analysis |
| **GIS professionals** | Export DEM data as 3D models for visualization in tools like BlenderGIS, ArcGIS Pro |

### 6.2 Usage Modes

1. **Web app** (touchterrain.org) — point-and-click, no installation needed
2. **Standalone Python script** — batch processing, automation, shell scripting
3. **Jupyter notebook** — interactive with geemap-based area selection
4. **Google Colab** — free, pre-configured, easiest entry point
5. **Docker container** — reproducible environment

---

## 7. Related Projects and Ecosystem

| Project | Relationship |
|---------|-------------|
| **[DEM2STL](https://github.com/ansonl/DEM2STL)** | Batch processing wrapper around TouchTerrain standalone; uses TouchTerrain as a dependency |
| **[TouchTerrain_jupyter_docker](https://github.com/ChHarding/TouchTerrain_jupyter_docker)** | Official Docker container for running the Jupyter standalone version |
| **[CartTerra](https://cartterra.com/)** | Commercial terrain model generator (STL/3MF/GLB); alternative approach |
| **[geemap](https://github.com/giswqs/geemap)** | Used in Jupyter notebooks for interactive area digitization |
| **Terrain2STL** | Web-based alternative (simpler, less configurable) |
| **BlenderGIS** | Blender plugin for GIS data; TouchTerrain can export in "centered" geo-coords mode for BlenderGIS import |
| **QGIS** | GIS software that can produce similar output with plugins, but TouchTerrain offers a more streamlined workflow |

### TouchTerrain's Differentiators vs Alternatives

- **Free and open-source** (most web alternatives are commercial or limited)
- **Multiple DEM sources** via Google Earth Engine (not just one provider)
- **Polygon masking** (arbitrary shapes, not just rectangles)
- **GPX path overlay** (unique feature for trail/hiking models)
- **Multi-tile support** (for large models spanning multiple print beds)
- **Bottom image relief** (emboss logos or text on the underside)
- **Server + standalone + notebook** modes (flexible deployment)
- **CNC-ready** (models work for both 3D printing and CNC)

---

## 8. Strengths, Limitations, and Gaps

### 8.1 Strengths

1. **Accessibility** — The web app at touchterrain.org requires zero installation and provides a simple, intuitive interface
2. **Comprehensive DEM coverage** — 10 different elevation datasets from GEE plus local file support
3. **Thoughtful 3D printing parameters** — Print resolution, base thickness, z-scale, and tiling are all well-calibrated for real-world 3D printing
4. **Robust NaN handling** — Coastlines, polygon masks, and undefined cells are handled with sophisticated border smoothing, hole filling, and diagonal cleanup
5. **Large model support** — Temp file fallback for models exceeding memory limits, single-tile extraction for very large models
6. **Active maintenance** — 8+ years of continuous development (2016–2025), responsive to community feedback
7. **Multiple deployment modes** — Web, standalone, Jupyter, Colab, Docker
8. **Well-documented** — Extensive README with parameter explanations, changelog, and example configs
9. **KML/KMZ polygon support** — Allows non-rectangular model boundaries
10. **GPX overlay** — Unique feature for creating trail/hiking models with raised paths

### 8.2 Limitations

1. **Google Earth Engine dependency** — Online mode requires a GEE service account; subject to GEE's 10 megapixel download limit and quota restrictions
2. **GDAL installation difficulty** — The hardest dependency to install; requires C++ compiler or pre-built wheels
3. **No AMF/3MF output** — Only STL and OBJ mesh formats; modern 3D printing formats not supported
4. **Single-user server** — The Flask app handles one request at a time; no queuing system for concurrent users
5. **Memory pressure** — Large models (>150MB) can exceed server limits; temp file mode helps but doesn't solve all cases
6. **Multiprocessing broken** — The code notes "multi-core processing is currently broken" and falls back to single-core
7. **Python 3.8+ only** — No current support for newer Python features or type hints
8. **Testing is minimal** — Tests exist but use `@unittest.skip()` decorators; coverage is incomplete
9. **Mixed licensing** — Source headers say GPL, setup.py says MIT (potential conflict)
10. **Arctic/Antarctic projection gaps** — Polar stereographic is used for high latitudes, but some edge cases may not be handled correctly
11. **No progress reporting in standalone** — Only stderr output during processing; no percentage or ETA
12. **KMZ support** — Explicitly noted as not supported for polygon files
13. **GPX limitations** — Paths are extruded pixels, not proper 90° walls; high printres needed for crisp paths
14. **Code contains extensive commented-out debug code** — Large blocks of commented-out test data in `TouchTerrainEarthEngine.py` and `grid_tesselate.py`

### 8.3 Gaps and Opportunities

| Gap | Opportunity |
|-----|-------------|
| No modern mesh formats (3MF, AMF) | Add 3MF export for better slicer compatibility |
| No web-based queuing | Add Celery/Redis job queue for concurrent users |
| Broken multiprocessing | Fix and re-enable parallel tile processing |
| No type hints | Modernize Python codebase with type annotations |
| No CI/CD pipeline | Add GitHub Actions for automated testing |
| No API documentation | Add Sphinx/autodoc for public functions |
| Limited testing | Expand test coverage beyond happy-path scenarios |
| No SVG/DXF output | Could enable laser cutting and 2D contour maps |
| No real-time preview in standalone | K3D exists but could be more integrated |
| No bathymetry support beyond ETOPO1 | Integrate more bathymetric datasets |
| Web app has no authentication | reCAPTCHA v3 was recently added but basic |
| No WebGPU/WebXR preview | Current preview uses aging Three.js WebGL code |

---

## 9. Code Quality Observations

### 9.1 Strengths

- **Well-structured module layout** — Clean separation between `common/` (core logic) and `server/` (web UI)
- **Comprehensive parameter system** — All processing parameters are well-documented with sensible defaults
- **Backward compatibility maintained** — Changelog shows careful handling of breaking changes across 8+ years
- **Community contributions integrated** — GPX paths (KohlhardtC), offset masks (Anson Liu), no_normals optimization (idenc), kmz support (Nick Booher)

### 9.2 Concerns

- **Large monolithic functions** — `get_zipped_tiles()` in `TouchTerrainEarthEngine.py` is ~800 lines; `process_tile()` handles everything from raster prep to mesh generation in one function
- **Extensive debug debris** — Many commented-out numpy array test blocks, print statements to stderr, and `DEV_MODE` flags
- **Mixed concerns** — Coordinate system math, raster processing, file I/O, and mesh generation are interleaved rather than cleanly separated
- **Error handling** — Uses `assert` for input validation (raises `AssertionError`), which is fragile and unhelpful for users
- **Global state** — Earth Engine initialization at module import time (`import ee` → `ee.Initialize()`) makes testing and offline use harder
- **Magic numbers** — Values like `16384` (elevation threshold), `0.5` (base thickness minimum), and `0.8` (bottom relief ratio) are hardcoded
- **Variable naming** — `npim`, `bllat`, `trlon` are terse and inconsistent; mix of abbreviations and full words
- **No async** — The server uses blocking I/O for Earth Engine downloads (urllib with retries)
- **Type safety** — No type hints, no input validation framework, `None` vs empty string confusion (`""` vs `None` for polygon URLs)

### 9.3 Notable Design Decisions

1. **Custom mesh generation** — Rather than using an established library (like `trimesh` or `numpy-stl`), the project implements its own grid-to-triangle tessellation from scratch in `grid_tesselate.py`. This gives fine-grained control over NaN handling, border smoothing, and multi-tile alignment, but makes the code harder to maintain.

2. **PIL for resampling** — Uses Pillow (PIL) for bilinear resampling rather than GDAL's built-in resampling, likely for finer control over NaN handling during interpolation.

3. **Service account authentication** — Uses a Google Cloud service account rather than OAuth user flow, which simplifies the web app but requires maintaining the service account credentials.

4. **Stream-based STL writing** — Large models write directly to temp files in 10,000-triangle chunks to avoid memory exhaustion, rather than building the entire mesh in RAM. This is a pragmatic optimization.

5. **Single-function orchestrator** — `get_zipped_tiles()` serves as the single entry point for all processing, accepting ~40 keyword arguments. This makes the API simple but the function complex.

6. **Bresenham's algorithm for GPX** — The GPX overlay uses Bresenham's line algorithm (classic rasterization) to draw paths on the DEM raster, which is efficient but produces pixelated paths rather than smooth curves.

7. **Edge-padded tiling** — Each tile gets a 1-cell fringe from its neighbor, ensuring seamless stitching when tiles are printed separately.

---

## 10. Configuration Deep Dive

### 10.1 Server Config (`touchterrain/server/config.py`)

```python
NUM_CORES = 0                    # 0 = use all cores, 1 = single core (debug)
MAX_CELLS = 3000 * 3000          # Above this: use temp files instead of memory
MAX_CELLS_PERMITED = 500 * 500 * 4  # Above this: refuse to process
DOWNLOADS_FOLDER = "..."          # Where ZIP files are served from
PREVIEWS_FOLDER = "..."           # Where STL previews are extracted
TMP_FOLDER = "..."                # Server temp directory
GOOGLE_ANALYTICS_TRACKING_ID = "..."
GOOGLE_MAPS_KEY_FILE = "GoogleMapsKey.txt"
RECAPTCHA_V3_KEYS_FILE = "RecaptchaKeys.txt"
```

### 10.2 Common Config (`touchterrain/common/config.py`)

```python
EE_ACCOUNT = 'earthengine@touchterrain.iam.gserviceaccount.com'
EE_CREDS = '~/earthengine/.config/.private-key.json'
EE_PROJECT = 'touchterrainstandalone2022'
PROJ_DIR = None  # Override for GDAL PROJ database path
```

### 10.3 Processing Parameters (JSON/Python dict)

Full parameter list documented in the README — ~30 configurable options covering DEM source, geographic bounds, print settings, output format, masking, GPX, and more.

---

## 11. Server Architecture

The web application is a classic Flask + Gunicorn setup:

```
Browser → reCAPTCHA v3 → index.html (Google Maps + parameters)
                                │
                          POST /export
                                │
                    ┌───────────▼───────────────┐
                    │  preflight_generator()       │
                    │  (streaming response)       │
                    │                              │
                    │  1. Parse parameters          │
                    │  2. Check cell count limit    │
                    │  3. Handle KML upload          │
                    │  4. Call get_zipped_tiles()   │
                    │  5. Move ZIP to downloads/    │
                    │  6. Return download link      │
                    └──────────────────────────────┘
                                │
                     ZIP file served from /download/
                     STL preview served from /preview/
```

Key server behaviors:
- **reCAPTCHA v3** protects against bots before showing the main interface
- **Streaming response** (`stream_with_context`) shows progress during processing
- **5-minute timeout** — JavaScript timeout in case the server hangs
- **Auto-cleanup** — `tmpwatch` removes files older than 6 hours
- **Cell count guard** — Refuses processing if estimated cell count exceeds `MAX_CELLS_PERMITED`
- **3D preview** — Extracts STL files from ZIP and renders them in-browser using Three.js

---

## 12. Version History Highlights

| Version | Date | Key Changes |
|---------|------|-------------|
| 0.10 | Dec 2016 | Initial release (Python 2.7, GAE-based) |
| 2.0 | Aug 2019 | 3D preview, GeoTIFF in ZIP, source-resolution export |
| 3.0 | Sep 2020 | Bootstrap 4 GUI rewrite, coordinate text entry, place search |
| 3.0.3 | Nov 2020 | Polygon outline optimization |
| 3.1 | Nov 2020 | Optimized wall border outlines for polygon models |
| 3.2 | Mar 2021 | Added Canadian CDEM and Australian 5M DEM |
| 3.4 | Apr 2021 | Fixed KML/KMZ bug, auto z-scale, uniform scaling |
| 3.5 | Oct 2021 | Large file temp file support, offset masks, hole filling (contributed by Anson Liu), simple 2-triangle bottom |
| 3.5.1 | Jan 2022 | Simplified bottom (2 triangles) for smaller files |
| 3.5.2 | Dec 2022 | Colab/Binder notebooks, NED→3DEP rename |
| 3.6 | Feb 2023 | Min elevation override, landing screen |
| 3.6.1 | (later) | `tilewidth_scale` parameter |
| 3.7.0 | Feb 2025 | Current version (setup.py); bottom_elevation support, throughwater case, reCAPTCHA v3, dirty_triangles option |

---

## 13. Testing

The project includes a minimal test suite:

- `test/test_TouchTerrain_standalone.py` — Tests defined with `@unittest.skip()` decorators; must be manually enabled
- `test/test_TouchTerrainGPX.py` — GPX path overlay tests
- `test/TouchTerrain_test_matrix.csv` — Parameter matrix for test cases
- `test/SheepMtn.tif` — Sample GeoTIFF for testing
- `test/sheepMtn_outline.kml` — Sample KML polygon
- `test/bottom_image_test.png` — Sample bottom relief image

**Test coverage is very low.** Many features (polygon masking, multi-tile, GPX, offset masks, bottom elevation) have limited or no automated testing. The test infrastructure exists but is not actively maintained.

---

## 14. Summary Assessment

TouchTerrain is a **mature, well-documented, feature-rich tool** that has successfully served the geoscience and maker communities for 8+ years. Its primary value proposition — making 3D-printable terrain models accessible to non-experts — remains unique in the open-source ecosystem.

**The codebase shows its age** in ways that are typical of long-lived academic software: monolithic functions, extensive debug debris, mixed licensing, and limited test coverage. The core mesh generation algorithm is custom-built and handles edge cases (NaN borders, polygon clipping, multi-tile alignment) that would be difficult to replicate with off-the-shelf libraries.

**Key risks:**
- Google Earth Engine policy changes could break online functionality
- GDAL remains a fragile dependency for new users
- The multiprocessing path is broken, limiting performance for multi-tile models
- The single-request server architecture limits scalability

**Key opportunities:**
- Modernize mesh output (3MF, AMF)
- Fix multiprocessing for multi-core tile processing
- Add a job queue for the web server
- Expand test coverage
- Refactor the monolithic `get_zipped_tiles()` function
- Add type hints and API documentation
- Integrate with modern Python packaging (pyproject.toml)

---

*Report generated by deep analysis of the TouchTerrain_for_CAGEO repository and online research.*