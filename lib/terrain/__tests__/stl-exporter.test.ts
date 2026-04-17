import { describe, it, expect } from "vitest";
import { exportBinarySTL } from "../stl-exporter";
import type { MeshData } from "../mesh-generator";

function makeMesh(
  vertices: number[],
  indices: number[]
): MeshData {
  const verts = new Float64Array(vertices);
  const idx = new Uint32Array(indices);
  return {
    vertices: verts,
    indices: idx,
    normals: new Float32Array(0),
    vertexColors: new Float32Array(0),
    vertexCount: vertices.length / 3,
    faceCount: indices.length / 3,
  };
}

describe("exportBinarySTL", () => {
  it("produces a valid binary STL with correct header", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportBinarySTL(mesh);
    const view = new DataView(buffer);

    const header = String.fromCharCode(
      ...Array.from(new Uint8Array(buffer, 0, 15))
    );
    expect(header).toContain("Terrain Model");

    const faceCount = view.getUint32(80, true);
    expect(faceCount).toBe(1);
  });

  it("encodes correct number of faces", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
      [0, 1, 2, 1, 3, 2]
    );
    const buffer = exportBinarySTL(mesh);
    const view = new DataView(buffer);
    const faceCount = view.getUint32(80, true);
    expect(faceCount).toBe(2);
  });

  it("produces correct total file size", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportBinarySTL(mesh);
    // Header(80) + face count(4) + 1 face * (normal(12) + 3 vertices(36) + attr(2)) = 134
    expect(buffer.byteLength).toBe(80 + 4 + 1 * 50);
  });
});