import { describe, it, expect } from "vitest";
import { exportGLB } from "../glb-exporter";
import type { MeshData } from "../mesh-generator";

function makeMesh(
  vertices: number[],
  indices: number[]
): MeshData {
  const verts = new Float64Array(vertices);
  const idx = new Uint32Array(indices);
  const normals = new Float32Array(vertices.length);
  const colors = new Float32Array(vertices.length);
  for (let i = 0; i < vertices.length; i += 3) {
    normals[i] = 0;
    normals[i + 1] = 0;
    normals[i + 2] = -1;
    colors[i] = 0.5;
    colors[i + 1] = 0.5;
    colors[i + 2] = 0.5;
  }
  return {
    vertices: verts,
    indices: idx,
    normals,
    vertexColors: colors,
    vertexCount: vertices.length / 3,
    faceCount: indices.length / 3,
  };
}

describe("exportGLB", () => {
  it("produces a valid GLB with correct magic number", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportGLB(mesh);
    const view = new DataView(buffer);

    const magic = view.getUint32(0, true);
    expect(magic).toBe(0x46546c67);
  });

  it("has correct GLTF version", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportGLB(mesh);
    const view = new DataView(buffer);
    const version = view.getUint32(4, true);
    expect(version).toBe(2);
  });

  it("total length matches the header", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportGLB(mesh);
    const view = new DataView(buffer);
    const totalLength = view.getUint32(8, true);
    expect(buffer.byteLength).toBe(totalLength);
  });

  it("contains valid JSON chunk", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportGLB(mesh);
    const view = new DataView(buffer);

    const jsonChunkLength = view.getUint32(12, true);
    const jsonChunkType = view.getUint32(16, true);
    expect(jsonChunkLength).toBeGreaterThan(0);
    expect(jsonChunkType).toBe(0x4e4f534a);

    const jsonBytes = new Uint8Array(buffer, 20, jsonChunkLength);
    const decoder = new TextDecoder();
    const jsonStr = decoder.decode(jsonBytes).trim();
    const gltf = JSON.parse(jsonStr);

    expect(gltf.asset.version).toBe("2.0");
    expect(gltf.meshes).toBeDefined();
    expect(gltf.accessors).toBeDefined();
    expect(gltf.bufferViews).toBeDefined();
  });

  it("contains a BIN chunk", () => {
    const mesh = makeMesh(
      [0, 0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 2]
    );
    const buffer = exportGLB(mesh);
    const view = new DataView(buffer);

    const jsonChunkLength = view.getUint32(12, true);
    const binChunkOffset = 12 + 8 + jsonChunkLength;
    const binChunkType = view.getUint32(binChunkOffset + 4, true);
    expect(binChunkType).toBe(0x004e4942);
  });
});