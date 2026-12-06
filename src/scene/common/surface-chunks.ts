import { SubMesh } from '@babylonjs/core/Meshes/subMesh.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';

// Keep exactly the same vertices, normals, colors and triangles, but let Babylon
// reject distant river/bank sections before submitting their geometry to the GPU.
export function partitionSurface(mesh: Mesh, chunkLength = 32): void {
  const positions = mesh.getVerticesData('position'), indices = mesh.getIndices();
  if (!positions || !indices || !indices.length) return;
  const chunks = new Map<number, number[]>();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const chunk = Math.floor(Math.min(positions[a * 3 + 2], positions[b * 3 + 2], positions[c * 3 + 2]) / chunkLength);
    let triangles = chunks.get(chunk);
    if (!triangles) { triangles = []; chunks.set(chunk, triangles); }
    triangles.push(a, b, c);
  }
  if (chunks.size < 2) return;
  const ordered = [...chunks.entries()].sort((a, b) => a[0] - b[0]);
  const reordered: number[] = [];
  for (const [, triangles] of ordered) for (const index of triangles) reordered.push(index);
  mesh.setIndices(reordered);
  mesh.releaseSubMeshes();
  let start = 0;
  for (const [, triangles] of ordered) {
    new SubMesh(0, 0, mesh.getTotalVertices(), start, triangles.length, mesh);
    start += triangles.length;
  }
  mesh.metadata = { ...mesh.metadata, chunkedSurface: true };
}
