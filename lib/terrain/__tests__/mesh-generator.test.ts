import { describe, it, expect } from "vitest";
import { generateMesh } from "../mesh-generator";
import type { ElevationGrid } from "../raster-processor";

function makeGrid(data: number[], cols: number, rows: number): ElevationGrid {
  return {
    data: new Float64Array(data),
    cols,
    rows,
    cellSizeM: 30,
    minX: 0,
    minY: 0,
    nodataValue: -9999,
  };
}

describe("generateMesh", () => {
  it("generates a mesh from a flat 3x3 grid", () => {
    const grid = makeGrid(
      [100, 100, 100, 100, 100, 100, 100, 100, 100],
      3,
      3
    );
    const mesh = generateMesh(grid, {
      addBottomFace: true,
      addSideWalls: true,
      baseElevationM: 0,
      computeNormals: true,
      computeVertexColors: true,
    });

    expect(mesh.vertexCount).toBeGreaterThan(0);
    expect(mesh.faceCount).toBeGreaterThan(0);
    expect(mesh.indices.length % 3).toBe(0);
  });

  it("generates top faces for a simple grid", () => {
    const grid = makeGrid([0, 0, 0, 0], 2, 2);
    const mesh = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });

    // 2x2 grid = 1 quad = 2 triangles = 6 indices
    expect(mesh.faceCount).toBe(2);
  });

  it("skips NaN cells in the top surface", () => {
    const grid = makeGrid([0, NaN, 0, 0], 2, 2);
    const mesh = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });

    expect(mesh.faceCount).toBe(0);
  });

  it("includes bottom face when requested", () => {
    const grid = makeGrid([0, 0, 0, 0], 2, 2);
    const withBottom = generateMesh(grid, {
      addBottomFace: true,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });
    const withoutBottom = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });

    expect(withBottom.faceCount).toBeGreaterThan(withoutBottom.faceCount);
  });

  it("includes side walls when requested", () => {
    const grid = makeGrid([0, 0, 0, 0], 2, 2);
    const withWalls = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: true,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });
    const withoutWalls = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });

    expect(withWalls.faceCount).toBeGreaterThan(withoutWalls.faceCount);
  });

  it("computes normals when requested", () => {
    const grid = makeGrid([0, 0, 0, 0], 2, 2);
    const mesh = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: true,
      computeVertexColors: false,
    });

    expect(mesh.normals.length).toBe(mesh.vertexCount * 3);
  });

  it("computes vertex colors when requested", () => {
    const grid = makeGrid([0, 50, 100, 200], 2, 2);
    const mesh = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: true,
    });

    expect(mesh.vertexColors.length).toBe(mesh.vertexCount * 3);
    // Colors should be in [0, 1] range
    for (let i = 0; i < mesh.vertexColors.length; i++) {
      expect(mesh.vertexColors[i]).toBeGreaterThanOrEqual(0);
      expect(mesh.vertexColors[i]).toBeLessThanOrEqual(1);
    }
  });

  it("applies z-scale via the elevation data", () => {
    const grid = makeGrid([10, 10, 10, 10], 2, 2);
    const mesh = generateMesh(grid, {
      addBottomFace: false,
      addSideWalls: false,
      baseElevationM: 0,
      computeNormals: false,
      computeVertexColors: false,
    });

    // All vertices should have z = 10
    for (let i = 0; i < mesh.vertexCount; i++) {
      expect(mesh.vertices[i * 3 + 2]).toBe(10);
    }
  });

  it("generates a larger mesh from a 4x4 grid", () => {
    const grid = makeGrid(
      Array.from({ length: 16 }, (_, i) => i),
      4,
      4
    );
    const mesh = generateMesh(grid, {
      addBottomFace: true,
      addSideWalls: true,
      baseElevationM: 0,
      computeNormals: true,
      computeVertexColors: true,
    });

    // 3*3 = 9 quads = 18 top triangles
    // + 2 bottom triangles
    // + wall triangles
    expect(mesh.faceCount).toBeGreaterThan(18);
    expect(mesh.vertexCount).toBeGreaterThan(0);
  });
});