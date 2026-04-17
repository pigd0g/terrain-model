import type { ElevationGrid } from "./raster-processor";
import {
  applyZScale,
  computeAutoZScale,
  fillHoles,
  cleanUpDiags,
  replaceNoData,
} from "./raster-processor";
import { generateMesh } from "./mesh-generator";
import { exportBinarySTL } from "./stl-exporter";
import { exportGLB } from "./glb-exporter";
import type { BoundingBox } from "./coordinates";
import { estimateDimensions } from "./coordinates";

export type OutputFormat = "stl" | "glb";

export interface GenerationParams {
  bbox: BoundingBox;
  cellSizeM: number;
  zScale: number;
  autoZScale: boolean;
  targetHeightMm: number;
  format: OutputFormat;
  addBottomFace: boolean;
  addSideWalls: boolean;
  baseElevationM: number;
}

export interface GenerationResult {
  buffer: ArrayBuffer;
  filename: string;
  format: OutputFormat;
  vertexCount: number;
  faceCount: number;
  fileSizeBytes: number;
}

export interface GenerationProgress {
  stage: string;
  progress: number;
}

export type ProgressCallback = (progress: GenerationProgress) => void;

export async function generateTerrainModel(
  elevationData: ElevationGrid,
  params: GenerationParams,
  onProgress?: ProgressCallback
): Promise<GenerationResult> {
  onProgress?.({ stage: "Processing elevation data", progress: 0.1 });

  let grid = replaceNoData(elevationData);
  grid = fillHoles(grid);
  grid = cleanUpDiags(grid);

  onProgress?.({ stage: "Applying vertical exaggeration", progress: 0.2 });

  if (params.autoZScale) {
    const zScale = computeAutoZScale(grid, params.targetHeightMm);
    grid = applyZScale(grid, zScale);
  } else {
    grid = applyZScale(grid, params.zScale);
  }

  onProgress?.({ stage: "Generating mesh", progress: 0.4 });

  const mesh = generateMesh(grid, {
    addBottomFace: params.addBottomFace,
    addSideWalls: params.addSideWalls,
    baseElevationM: params.baseElevationM,
    computeNormals: true,
    computeVertexColors: true,
  });

  onProgress?.({ stage: "Exporting model", progress: 0.8 });

  let buffer: ArrayBuffer;
  let filename: string;

  if (params.format === "glb") {
    buffer = exportGLB(mesh);
    filename = "terrain.glb";
  } else {
    buffer = exportBinarySTL(mesh);
    filename = "terrain.stl";
  }

  onProgress?.({ stage: "Complete", progress: 1.0 });

  return {
    buffer,
    filename,
    format: params.format,
    vertexCount: mesh.vertexCount,
    faceCount: mesh.faceCount,
    fileSizeBytes: buffer.byteLength,
  };
}

export function estimateMeshSize(
  bbox: BoundingBox,
  cellSizeM: number
): { vertices: number; faces: number; estimatedBytes: number } {
  const { cols, rows } = estimateDimensions(bbox, cellSizeM);
  const topFaces = (cols - 1) * (rows - 1) * 2;
  const bottomFaces = 2;
  const wallFaces = 2 * (cols + rows) * 2;
  const totalFaces = topFaces + bottomFaces + wallFaces;
  const vertices = cols * rows;
  const estimatedBytes = totalFaces * 50 + vertices * 12;
  return { vertices, faces: totalFaces, estimatedBytes };
}