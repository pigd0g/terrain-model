import proj4 from "proj4";

const UTM_ZONES: Record<string, string> = {};
for (let i = 1; i <= 60; i++) {
  UTM_ZONES[i] = `+proj=utm +zone=${i} +datum=WGS84 +units=m +no_defs`;
}

const WGS84 = "+proj=longlat +datum=WGS84 +no_defs";

export function getUtmZone(longitude: number): number {
  return Math.floor((longitude + 180) / 6) + 1;
}

export function getUtmEpsg(zone: number): string {
  return `326${zone.toString().padStart(2, "0")}`;
}

export function latLonToUtm(
  lat: number,
  lon: number
): { x: number; y: number; zone: number } {
  const zone = getUtmZone(lon);
  const utmProj = UTM_ZONES[zone];
  const result = proj4(WGS84, utmProj, [lon, lat]);
  return { x: result[0], y: result[1], zone };
}

export function utmToLatLon(
  x: number,
  y: number,
  zone: number
): { lat: number; lon: number } {
  const utmProj = UTM_ZONES[zone];
  const result = proj4(utmProj, WGS84, [x, y]);
  return { lon: result[0], lat: result[1] };
}

export function arcDegreeInMeter(latitude: number): {
  latDegree: number;
  lonDegree: number;
} {
  const latRad = (latitude * Math.PI) / 180;
  const mPerDegLat = 111132.92 - 559.82 * Math.cos(2 * latRad) + 1.175 * Math.cos(4 * latRad) - 0.0023 * Math.cos(6 * latRad);
  const mPerDegLon = 111412.84 * Math.cos(latRad) - 93.5 * Math.cos(3 * latRad) + 0.118 * Math.cos(5 * latRad);
  return { latDegree: mPerDegLat, lonDegree: mPerDegLon };
}

export interface BoundingBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface UtmBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  zone: number;
}

export function boundingBoxToUtm(bbox: BoundingBox): UtmBounds {
  const sw = latLonToUtm(bbox.south, bbox.west);
  const ne = latLonToUtm(bbox.north, bbox.east);

  return {
    minX: sw.x,
    minY: sw.y,
    maxX: ne.x,
    maxY: ne.y,
    zone: sw.zone,
  };
}

export function estimateCellCount(bbox: BoundingBox, cellSizeM: number): number {
  const centerLat = (bbox.south + bbox.north) / 2;
  const { latDegree, lonDegree } = arcDegreeInMeter(centerLat);
  const widthM = (bbox.east - bbox.west) * lonDegree;
  const heightM = (bbox.north - bbox.south) * latDegree;
  const cols = Math.ceil(widthM / cellSizeM);
  const rows = Math.ceil(heightM / cellSizeM);
  return cols * rows;
}

export function estimateDimensions(
  bbox: BoundingBox,
  cellSizeM: number
): { cols: number; rows: number; widthM: number; heightM: number } {
  const centerLat = (bbox.south + bbox.north) / 2;
  const { latDegree, lonDegree } = arcDegreeInMeter(centerLat);
  const widthM = (bbox.east - bbox.west) * lonDegree;
  const heightM = (bbox.north - bbox.south) * latDegree;
  const cols = Math.ceil(widthM / cellSizeM);
  const rows = Math.ceil(heightM / cellSizeM);
  return { cols, rows, widthM, heightM };
}