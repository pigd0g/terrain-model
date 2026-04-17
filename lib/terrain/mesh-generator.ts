import type { ElevationGrid } from "./raster-processor";

export interface MeshData {
  vertices: Float64Array;
  indices: Uint32Array;
  normals: Float32Array;
  vertexColors: Float32Array;
  vertexCount: number;
  faceCount: number;
}

export interface MeshGenerationOptions {
  addBottomFace: boolean;
  addSideWalls: boolean;
  baseElevationM: number;
  computeNormals: boolean;
  computeVertexColors: boolean;
  colorRamp?: (normalizedElevation: number) => [number, number, number];
}

const DEFAULT_COLOR_RAMP = (t: number): [number, number, number] => {
  if (t < 0.25) {
    const s = t / 0.25;
    return [0, s, 1];
  } else if (t < 0.5) {
    const s = (t - 0.25) / 0.25;
    return [0, 1, 1 - s];
  } else if (t < 0.75) {
    const s = (t - 0.5) / 0.25;
    return [s, 1, 0];
  } else {
    const s = (t - 0.75) / 0.25;
    return [1, 1 - s, 0];
  }
};

export function generateMesh(
  grid: ElevationGrid,
  options: Partial<MeshGenerationOptions> = {}
): MeshData {
  const opts: MeshGenerationOptions = {
    addBottomFace: true,
    addSideWalls: true,
    baseElevationM: 0,
    computeNormals: true,
    computeVertexColors: true,
    colorRamp: DEFAULT_COLOR_RAMP,
    ...options,
  };

  const { data, cols, rows } = grid;
  const { min: elevMin, max: elevMax } = getElevationRangeLocal(data);
  const elevRange = elevMax - elevMin || 1;

  const topFaces = generateTopFaces(data, cols, rows);
  let allVertices: number[] = topFaces.vertices;
  let allIndices: number[] = topFaces.indices;

  if (opts.addBottomFace) {
    const bottomFaces = generateBottomFace(
      cols,
      rows,
      opts.baseElevationM,
      allVertices.length
    );
    allVertices = allVertices.concat(bottomFaces.vertices);
    allIndices = allIndices.concat(bottomFaces.indices);
  }

  if (opts.addSideWalls) {
    const walls = generateWalls(
      data,
      cols,
      rows,
      opts.baseElevationM,
      allVertices.length
    );
    allVertices = allVertices.concat(walls.vertices);
    allIndices = allIndices.concat(walls.indices);
  }

  const vertices = new Float64Array(allVertices);
  const indices = new Uint32Array(allIndices);
  const vertexCount = allVertices.length / 3;

  let normals: Float32Array = new Float32Array(new ArrayBuffer(0));
  if (opts.computeNormals) {
    normals = computeNormalsFlat(vertices, indices);
  }

  let vertexColors: Float32Array = new Float32Array(new ArrayBuffer(0));
  if (opts.computeVertexColors) {
    vertexColors = computeVertexColors(
      vertices,
      elevMin,
      elevRange,
      opts.colorRamp!
    );
  }

  return {
    vertices,
    indices,
    normals,
    vertexColors,
    vertexCount,
    faceCount: allIndices.length / 3,
  };
}

function getElevationRangeLocal(data: Float64Array): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!isNaN(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { min, max };
}

function generateTopFaces(
  data: Float64Array,
  cols: number,
  rows: number
): { vertices: number[]; indices: number[] } {
  const vertices: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const idx = j * cols + i;
      const z = data[idx];
      vertices.push(i, j, isNaN(z) ? 0 : z);
    }
  }

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const v0 = j * cols + i;
      const v1 = v0 + 1;
      const v2 = v0 + cols;
      const v3 = v2 + 1;

      if (isNaN(data[v0]) || isNaN(data[v1]) || isNaN(data[v2]) || isNaN(data[v3])) {
        continue;
      }

      indices.push(v0, v2, v1);
      indices.push(v1, v2, v3);
    }
  }

  return { vertices, indices };
}

function generateBottomFace(
  cols: number,
  rows: number,
  baseElevationM: number,
  vertexOffset: number
): { vertices: number[]; indices: number[] } {
  const vertices: number[] = [];
  const indices: number[] = [];

  const v0 = vertexOffset;
  const v1 = v0 + 1;
  const v2 = v0 + 2;
  const v3 = v0 + 3;

  vertices.push(0, 0, baseElevationM);
  vertices.push(cols - 1, 0, baseElevationM);
  vertices.push(0, rows - 1, baseElevationM);
  vertices.push(cols - 1, rows - 1, baseElevationM);

  indices.push(v0, v2, v1);
  indices.push(v1, v2, v3);

  return { vertices, indices };
}

function generateWalls(
  data: Float64Array,
  cols: number,
  rows: number,
  baseElevationM: number,
  vertexOffset: number
): { vertices: number[]; indices: number[] } {
  const vertices: number[] = [];
  const indices: number[] = [];

  function addWallSegment(
    topX: number, topY: number, topZ: number,
    nextX: number, nextY: number, nextZ: number
  ) {
    const v0 = vertexOffset + vertices.length / 3;
    vertices.push(topX, topY, topZ);
    vertices.push(topX, topY, baseElevationM);
    vertices.push(nextX, nextY, nextZ);
    vertices.push(nextX, nextY, baseElevationM);
    indices.push(v0, v0 + 1, v0 + 2);
    indices.push(v0 + 1, v0 + 3, v0 + 2);
  }

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const idx = j * cols + i;
      if (isNaN(data[idx])) continue;

      const x = i;
      const y = j;
      const z = data[idx];

      if (j === 0 || (j > 0 && isNaN(data[(j - 1) * cols + i]))) {
        const nextX = i < cols - 1 && !isNaN(data[j * cols + i + 1]) ? i + 1 : i;
        const nextZ = nextX !== i ? data[j * cols + nextX] : z;
        addWallSegment(x, y, z, nextX, y, nextZ);
      }
      if (j === rows - 1 || (j < rows - 1 && isNaN(data[(j + 1) * cols + i]))) {
        const nextX = i < cols - 1 && !isNaN(data[j * cols + i + 1]) ? i + 1 : i;
        const nextZ = nextX !== i ? data[j * cols + nextX] : z;
        addWallSegment(x, y + 1, z, nextX, y + 1, nextZ);
      }
      if (i === 0 || (i > 0 && isNaN(data[j * cols + i - 1]))) {
        const nextY = j < rows - 1 && !isNaN(data[(j + 1) * cols + i]) ? j + 1 : j;
        const nextZ = nextY !== j ? data[nextY * cols + i] : z;
        addWallSegment(x, y, z, x, nextY, nextZ);
      }
      if (i === cols - 1 || (i < cols - 1 && isNaN(data[j * cols + i + 1]))) {
        const nextY = j < rows - 1 && !isNaN(data[(j + 1) * cols + i]) ? j + 1 : j;
        const nextZ = nextY !== j ? data[nextY * cols + i] : z;
        addWallSegment(x + 1, y, z, x + 1, nextY, nextZ);
      }
    }
  }

  return { vertices, indices };
}

function computeNormalsFlat(
  vertices: Float64Array,
  indices: Uint32Array
): Float32Array {
  const normals = new Float32Array(vertices.length);

  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i];
    const i1 = indices[i + 1];
    const i2 = indices[i + 2];

    const ax = vertices[i1 * 3] - vertices[i0 * 3];
    const ay = vertices[i1 * 3 + 1] - vertices[i0 * 3 + 1];
    const az = vertices[i1 * 3 + 2] - vertices[i0 * 3 + 2];

    const bx = vertices[i2 * 3] - vertices[i0 * 3];
    const by = vertices[i2 * 3 + 1] - vertices[i0 * 3 + 1];
    const bz = vertices[i2 * 3 + 2] - vertices[i0 * 3 + 2];

    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

    const nnx = len > 0 ? nx / len : 0;
    const nny = len > 0 ? ny / len : 0;
    const nnz = len > 0 ? nz / len : -1;

    normals[i0 * 3] += nnx;
    normals[i0 * 3 + 1] += nny;
    normals[i0 * 3 + 2] += nnz;
    normals[i1 * 3] += nnx;
    normals[i1 * 3 + 1] += nny;
    normals[i1 * 3 + 2] += nnz;
    normals[i2 * 3] += nnx;
    normals[i2 * 3 + 1] += nny;
    normals[i2 * 3 + 2] += nnz;
  }

  for (let i = 0; i < normals.length; i += 3) {
    const x = normals[i];
    const y = normals[i + 1];
    const z = normals[i + 2];
    const len = Math.sqrt(x * x + y * y + z * z);
    if (len > 0) {
      normals[i] = x / len;
      normals[i + 1] = y / len;
      normals[i + 2] = z / len;
    } else {
      normals[i] = 0;
      normals[i + 1] = 0;
      normals[i + 2] = -1;
    }
  }

  return normals;
}

function computeVertexColors(
  vertices: Float64Array,
  elevMin: number,
  elevRange: number,
  colorRamp: (t: number) => [number, number, number]
): Float32Array {
  const colors = new Float32Array((vertices.length / 3) * 3);

  for (let i = 0; i < vertices.length / 3; i++) {
    const z = vertices[i * 3 + 2];
    const t = Math.max(0, Math.min(1, (z - elevMin) / elevRange));
    const [r, g, b] = colorRamp(t);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  return colors;
}

export const DEFAULT_OPTIONS: MeshGenerationOptions = {
  addBottomFace: true,
  addSideWalls: true,
  baseElevationM: 0,
  computeNormals: true,
  computeVertexColors: true,
  colorRamp: DEFAULT_COLOR_RAMP,
};