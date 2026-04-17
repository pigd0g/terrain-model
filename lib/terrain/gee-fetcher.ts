import type { BoundingBox } from "./coordinates";

export interface GEEConfig {
  privateKey: string;
  clientEmail: string;
}

const MAX_PIXELS_PER_REQUEST = 10_000_000;

export async function authenticateEE(config: GEEConfig): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ee = await import("@google/earthengine") as any;
  return new Promise((resolve, reject) => {
    ee.Authenticate(config.privateKey, (err?: Error) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function initializeEE(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ee = await import("@google/earthengine") as any;
  return new Promise((resolve, reject) => {
    ee.Initialize(null, null, (err?: Error) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function fetchElevationData(
  bbox: BoundingBox,
  cellSizeM: number,
  config: GEEConfig
): Promise<{
  data: Float64Array;
  cols: number;
  rows: number;
  cellSizeM: number;
  minX: number;
  minY: number;
  nodataValue: number;
}> {
  await authenticateEE(config);
  await initializeEE();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ee = await import("@google/earthengine") as any;

  const image = ee.Image("JAXA/ALOS/AW3D30/V4_1")
    .select("DSM")
    .resample("bilinear");

  const region = ee.Geometry.Rectangle([bbox.west, bbox.south, bbox.east, bbox.north], "EPSG:4326", false);

  const clipped = image.clip(region);

  const centerLat = (bbox.south + bbox.north) / 2;
  const { latDegree, lonDegree } = getArcDegrees(centerLat);
  const widthM = (bbox.east - bbox.west) * lonDegree;
  const heightM = (bbox.north - bbox.south) * latDegree;
  const cols = Math.ceil(widthM / cellSizeM);
  const rows = Math.ceil(heightM / cellSizeM);

  const totalCells = cols * rows;

  if (totalCells <= MAX_PIXELS_PER_REQUEST) {
    return fetchSingleRegion(clipped, bbox, cellSizeM, cols, rows, ee);
  } else {
    return fetchTiledRegion(image, bbox, cellSizeM, cols, rows, ee);
  }
}

function getArcDegrees(lat: number): { latDegree: number; lonDegree: number } {
  const latRad = (lat * Math.PI) / 180;
  const mPerDegLat = 111132.92 - 559.82 * Math.cos(2 * latRad) + 1.175 * Math.cos(4 * latRad);
  const mPerDegLon = 111412.84 * Math.cos(latRad) - 93.5 * Math.cos(3 * latRad) + 0.118 * Math.cos(5 * latRad);
  return { latDegree: mPerDegLat, lonDegree: mPerDegLon };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchSingleRegion(image: any, bbox: BoundingBox, cellSizeM: number, cols: number, rows: number, ee: any): Promise<{
  data: Float64Array; cols: number; rows: number; cellSizeM: number; minX: number; minY: number; nodataValue: number;
}> {
  const region = ee.Geometry.Rectangle([bbox.west, bbox.south, bbox.east, bbox.north], "EPSG:4326", false);

  const url = image.getDownloadUrl({ scale: cellSizeM, region, crs: "EPSG:4326" });

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GEE download failed: ${response.status} ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return parseGeoTIFF(arrayBuffer, cols, rows, bbox, cellSizeM);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchTiledRegion(image: any, bbox: BoundingBox, cellSizeM: number, totalCols: number, totalRows: number, ee: any): Promise<{
  data: Float64Array; cols: number; rows: number; cellSizeM: number; minX: number; minY: number; nodataValue: number;
}> {
  const maxCells = MAX_PIXELS_PER_REQUEST;
  const tilesX = Math.ceil(totalCols / Math.sqrt(maxCells));
  const tilesY = Math.ceil(totalRows / Math.sqrt(maxCells));

  const centerLat = (bbox.south + bbox.north) / 2;
  const { latDegree, lonDegree } = getArcDegrees(centerLat);
  const lonStep = (bbox.east - bbox.west) / tilesX;
  const latStep = (bbox.north - bbox.south) / tilesY;

  void latDegree;
  void lonDegree;

  const fullData = new Float64Array(totalCols * totalRows);
  fullData.fill(NaN);

  const colsPerTile = Math.ceil(totalCols / tilesX);
  const rowsPerTile = Math.ceil(totalRows / tilesY);

  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const tileBbox: BoundingBox = {
        west: bbox.west + tx * lonStep,
        south: bbox.south + ty * latStep,
        east: bbox.west + (tx + 1) * lonStep,
        north: bbox.south + (ty + 1) * latStep,
      };

      try {
        const tileResult = await fetchSingleRegion(image, tileBbox, cellSizeM, colsPerTile, rowsPerTile, ee);

        const destX = tx * colsPerTile;
        const destY = ty * rowsPerTile;
        for (let r = 0; r < tileResult.rows && destY + r < totalRows; r++) {
          for (let c = 0; c < tileResult.cols && destX + c < totalCols; c++) {
            const srcIdx = r * tileResult.cols + c;
            const dstIdx = (destY + r) * totalCols + (destX + c);
            fullData[dstIdx] = tileResult.data[srcIdx];
          }
        }
      } catch (err) {
        console.error(`Tile (${tx}, ${ty}) failed:`, err);
      }
    }
  }

  return { data: fullData, cols: totalCols, rows: totalRows, cellSizeM, minX: bbox.west, minY: bbox.south, nodataValue: -9999 };
}

async function parseGeoTIFF(arrayBuffer: ArrayBuffer, _expectedCols: number, _expectedRows: number, bbox: BoundingBox, cellSizeM: number): Promise<{
  data: Float64Array; cols: number; rows: number; cellSizeM: number; minX: number; minY: number; nodataValue: number;
}> {
  const { data: rawData, width, height, nodata } = await decodeTIFF(arrayBuffer);

  const data = new Float64Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    data[i] = rawData[i] === nodata ? NaN : rawData[i];
  }

  return { data, cols: width, rows: height, cellSizeM, minX: bbox.west, minY: bbox.south, nodataValue: -9999 };
}

async function decodeTIFF(arrayBuffer: ArrayBuffer): Promise<{
  data: Float64Array; width: number; height: number; nodata: number;
}> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const GeoTIFF = await import("geotiff") as any;
    const tiff = await GeoTIFF.fromArrayBuffer(arrayBuffer);
    const image = await tiff.getImage();
    const width = image.getWidth();
    const height = image.getHeight();
    const rasters = await image.readRasters();
    const nodata = image.getGDALNoData() ?? -9999;
    const band = rasters[0];
    const data = new Float64Array(band.length);
    for (let i = 0; i < band.length; i++) {
      data[i] = band[i];
    }
    return { data, width, height, nodata };
  } catch {
    throw new Error("GeoTIFF decoding failed. Install geotiff package: npm install geotiff");
  }
}

export { MAX_PIXELS_PER_REQUEST };