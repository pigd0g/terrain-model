import type { MeshData } from "./mesh-generator";

const GLTF_MAGIC = 0x46546c67;
const GLTF_VERSION = 2;
const JSON_CHUNK_TYPE = 0x4e4f534a;
const BIN_CHUNK_TYPE = 0x004e4942;

export function exportGLB(mesh: MeshData): ArrayBuffer {
  const vertexCount = mesh.vertexCount;

  const positionData = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount * 3; i++) {
    positionData[i] = mesh.vertices[i];
  }

  const indexData = new Uint32Array(mesh.indices);
  const normalData = new Float32Array(mesh.normals);
  const colorData = new Float32Array(mesh.vertexColors);

  const posByteLen = positionData.byteLength;
  const idxByteLen = indexData.byteLength;
  const normByteLen = normalData.byteLength;
  const colorByteLen = colorData.byteLength;

  const posOffset = 0;
  const normOffset = posOffset + padTo4(posByteLen);
  const colorOffset = normOffset + padTo4(normByteLen);
  const idxOffset = colorOffset + padTo4(colorByteLen);
  const binTotalLen = idxOffset + padTo4(idxByteLen);

  const binBuffer = new Uint8Array(binTotalLen);
  binBuffer.set(new Uint8Array(positionData.buffer, positionData.byteOffset, posByteLen), posOffset);
  binBuffer.set(new Uint8Array(normalData.buffer, normalData.byteOffset, normByteLen), normOffset);
  binBuffer.set(new Uint8Array(colorData.buffer, colorData.byteOffset, colorByteLen), colorOffset);
  binBuffer.set(new Uint8Array(indexData.buffer, indexData.byteOffset, idxByteLen), idxOffset);

  const gltfJson = {
    asset: { version: "2.0", generator: "terrain-model" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{
      primitives: [{
        attributes: {
          POSITION: 0,
          ...(normByteLen > 0 ? { NORMAL: 1 } : {}),
          ...(colorByteLen > 0 ? { COLOR_0: 2 } : {}),
        },
        indices: 3,
        material: 0,
      }],
    }],
    materials: [{
      pbrMetallicRoughness: {
        metallicFactor: 0,
        roughnessFactor: 1,
      },
    }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: vertexCount,
        type: "VEC3",
        min: computeMin(positionData, 3),
        max: computeMax(positionData, 3),
      },
      ...(normByteLen > 0 ? [{
        bufferView: 1,
        componentType: 5126,
        count: vertexCount,
        type: "VEC3",
      }] : []),
      ...(colorByteLen > 0 ? [{
        bufferView: 2,
        componentType: 5126,
        count: vertexCount,
        type: "VEC3",
      }] : []),
      {
        bufferView: normByteLen > 0 ? (colorByteLen > 0 ? 3 : 2) : (colorByteLen > 0 ? 2 : 1),
        componentType: 5125,
        count: mesh.faceCount * 3,
        type: "SCALAR",
      },
    ],
    bufferViews: [
      {
        buffer: 0,
        byteOffset: posOffset,
        byteLength: posByteLen,
        target: 34962,
      },
      ...(normByteLen > 0 ? [{
        buffer: 0,
        byteOffset: normOffset,
        byteLength: normByteLen,
        target: 34962,
      }] : []),
      ...(colorByteLen > 0 ? [{
        buffer: 0,
        byteOffset: colorOffset,
        byteLength: colorByteLen,
        target: 34962,
      }] : []),
      {
        buffer: 0,
        byteOffset: idxOffset,
        byteLength: idxByteLen,
        target: 34963,
      },
    ],
    buffers: [{
      byteLength: binTotalLen,
    }],
  };

  const jsonStr = JSON.stringify(gltfJson);
  const jsonEncoder = new TextEncoder();
  let jsonData = jsonEncoder.encode(jsonStr);
  const jsonPaddedLen = padTo4(jsonData.byteLength);
  if (jsonData.byteLength < jsonPaddedLen) {
    const padded = new Uint8Array(jsonPaddedLen);
    padded.set(jsonData);
    padded.fill(0x20, jsonData.byteLength);
    jsonData = padded;
  }

  const totalLen = 12 + 8 + jsonPaddedLen + 8 + binTotalLen;
  const glb = new ArrayBuffer(totalLen);
  const view = new DataView(glb);

  let off = 0;
  view.setUint32(off, GLTF_MAGIC, true); off += 4;
  view.setUint32(off, GLTF_VERSION, true); off += 4;
  view.setUint32(off, totalLen, true); off += 4;

  view.setUint32(off, jsonPaddedLen, true); off += 4;
  view.setUint32(off, JSON_CHUNK_TYPE, true); off += 4;
  new Uint8Array(glb, off, jsonPaddedLen).set(jsonData); off += jsonPaddedLen;

  view.setUint32(off, binTotalLen, true); off += 4;
  view.setUint32(off, BIN_CHUNK_TYPE, true); off += 4;
  new Uint8Array(glb, off, binTotalLen).set(binBuffer); off += binTotalLen;

  return glb;
}

function padTo4(n: number): number {
  return Math.ceil(n / 4) * 4;
}

function computeMin(data: Float32Array, componentCount: number): number[] {
  const result: number[] = new Array(componentCount).fill(Infinity);
  const vertexCount = data.length / componentCount;
  for (let v = 0; v < vertexCount; v++) {
    for (let c = 0; c < componentCount; c++) {
      const val = data[v * componentCount + c];
      if (val < result[c]) result[c] = val;
    }
  }
  return result;
}

function computeMax(data: Float32Array, componentCount: number): number[] {
  const result: number[] = new Array(componentCount).fill(-Infinity);
  const vertexCount = data.length / componentCount;
  for (let v = 0; v < vertexCount; v++) {
    for (let c = 0; c < componentCount; c++) {
      const val = data[v * componentCount + c];
      if (val > result[c]) result[c] = val;
    }
  }
  return result;
}