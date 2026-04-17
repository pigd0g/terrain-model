import type { MeshData } from "./mesh-generator";

export function exportBinarySTL(mesh: MeshData): ArrayBuffer {
  const HEADER_SIZE = 80;
  const FACE_SIZE = 12 * 4 + 2;
  const totalSize = HEADER_SIZE + 4 + mesh.faceCount * FACE_SIZE;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  const header = "Terrain Model STL";
  for (let i = 0; i < header.length && i < 80; i++) {
    view.setUint8(i, header.charCodeAt(i));
  }

  view.setUint32(HEADER_SIZE, mesh.faceCount, true);

  let offset = HEADER_SIZE + 4;

  for (let f = 0; f < mesh.faceCount; f++) {
    const i0 = mesh.indices[f * 3];
    const i1 = mesh.indices[f * 3 + 1];
    const i2 = mesh.indices[f * 3 + 2];

    const v0x = mesh.vertices[i0 * 3];
    const v0y = mesh.vertices[i0 * 3 + 1];
    const v0z = mesh.vertices[i0 * 3 + 2];
    const v1x = mesh.vertices[i1 * 3];
    const v1y = mesh.vertices[i1 * 3 + 1];
    const v1z = mesh.vertices[i1 * 3 + 2];
    const v2x = mesh.vertices[i2 * 3];
    const v2y = mesh.vertices[i2 * 3 + 1];
    const v2z = mesh.vertices[i2 * 3 + 2];

    const e1x = v1x - v0x;
    const e1y = v1y - v0y;
    const e1z = v1z - v0z;
    const e2x = v2x - v0x;
    const e2y = v2y - v0y;
    const e2z = v2z - v0z;

    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len > 0) {
      nx /= len;
      ny /= len;
      nz /= len;
    }

    view.setFloat32(offset, nx, true); offset += 4;
    view.setFloat32(offset, ny, true); offset += 4;
    view.setFloat32(offset, nz, true); offset += 4;

    view.setFloat32(offset, v0x, true); offset += 4;
    view.setFloat32(offset, v0y, true); offset += 4;
    view.setFloat32(offset, v0z, true); offset += 4;

    view.setFloat32(offset, v1x, true); offset += 4;
    view.setFloat32(offset, v1y, true); offset += 4;
    view.setFloat32(offset, v1z, true); offset += 4;

    view.setFloat32(offset, v2x, true); offset += 4;
    view.setFloat32(offset, v2y, true); offset += 4;
    view.setFloat32(offset, v2z, true); offset += 4;

    view.setUint16(offset, 0, true); offset += 2;
  }

  return buffer;
}