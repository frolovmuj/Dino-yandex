import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';

/** A crooked, layered icicle rather than a straight cone. Origin is its frozen root. */
export function createIcicleGeometry(scene: Scene, name: string, radius: number, length: number, variant: number) {
  const sides = 9;
  const profile = [[0, 0.87], [0.08, 1], [0.23, 0.76], [0.43, 0.56], [0.64, 0.33], [0.83, 0.14], [1, 0]];
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  for (const [depth, width] of profile) {
    for (let j = 0; j < sides; j++) {
      const a = j * Math.PI * 2 / sides;
      const uneven = 1 + 0.11 * Math.sin(j * 2.7 + variant) + 0.045 * Math.sin(depth * 19 + j);
      const r = radius * width * uneven;
      positions.push(Math.cos(a) * r + radius * 0.22 * depth ** 2 * Math.sin(variant + 1),
        -length * depth, Math.sin(a) * r + radius * 0.15 * depth ** 2);
      // Alternating pale faces read as frozen striations without transparent sorting artefacts.
      const pale = j % 3 === 0 ? 1 : 0.78 + 0.1 * depth;
      colors.push(pale, 0.93 + 0.07 * depth, 1, 1);
    }
  }
  for (let row = 0; row < profile.length - 1; row++) for (let j = 0; j < sides; j++) {
    const a = row * sides + j, b = row * sides + (j + 1) % sides;
    indices.push(a, b, a + sides);
    if (row < profile.length - 2) indices.push(b, b + sides, a + sides);
  }
  for (let j = 1; j < sides - 1; j++) indices.push(0, j + 1, j);
  const normals: number[] = []; VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors;
  const mesh = new Mesh(name, scene); data.applyToMesh(mesh); mesh.convertToFlatShadedMesh();
  mesh.receiveShadows = true; mesh.metadata = { model: 'icicle-arch', role: 'preview', physical: false };
  return mesh;
}
