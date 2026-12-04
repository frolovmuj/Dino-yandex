import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Chasm, CourseRuntime } from '../../levels/types.ts';

export function createChasm(scene: Scene, course: CourseRuntime, gap: Chasm, rows: number[]) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const palette = ['#e7ffed', '#a2dfcf', '#579ba3', '#556d79', '#494864', '#494864',
    '#795560', '#b86d57', '#e69e71', '#ad6659', '#d99b73'].map(hex => Color3.FromHexString(hex));
  for (const [i, z] of rows.entries()) {
    const lip = course.waterEdge(gap.side, z);
    const bank = course.center(z) + gap.side * course.halfWidth(z);
    const span = bank - lip;
    const ledge = Math.sin(z * 0.85) * 0.27;
    const depth = Math.min(1, Math.abs(span) * 0.6);
    // Cross-section from the foaming lip down the falls, across the bed and up the rock face.
    const section = [
      [lip - gap.side * 0.18, 0.045], [lip, 0.04], [lip + span * 0.055, -1.7 + ledge],
      [lip + span * 0.12, -3.2], [lip + span * 0.2, -7.5],
      [lip + span * 0.69, -7.5], [lip + span * 0.81, -4.1 + ledge],
      [lip + span * 0.86, -2.6 + ledge], [lip + span * 0.93, -2.4 + ledge],
      [lip + span * 0.96, -1.95 + ledge], [bank + gap.side * 0.12, 0.1],
    ];
    for (const [j, [x, y]] of section.entries()) {
      positions.push(x, y < 0 ? y * depth : y, z);
      const tone = 0.93 + 0.07 * Math.cos(i * 2.8 + j);
      const color = palette[j];
      colors.push(color.r * tone, color.g * tone, color.b * tone, 1);
      if (i > 0 && j > 0) {
        const k = positions.length / 3 - 1, n = section.length;
        if (gap.side === 1) indices.push(k - n - 1, k - n, k - 1, k - 1, k - n, k);
        else indices.push(k - n - 1, k - 1, k - n, k - 1, k, k - n);
      }
    }
  }
  const mesh = new Mesh('canyon drop', scene);
  const data = new VertexData(), normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors;
  data.applyToMesh(mesh);
  const materialName = 'canyon strata and falls';
  const material = scene.getMaterialByName(materialName) ?? new StandardMaterial(materialName, scene);
  material.backFaceCulling = false;
  if (material instanceof StandardMaterial) material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.receiveShadows = true;

  // Pale streams bend over the lip and taper into the gorge.
  const foamPositions: number[] = [], foamIndices: number[] = [];
  for (let z = gap.startZ + 1.5; z < gap.endZ - 1; z += 0.87) {
    const start = course.waterEdge(gap.side, z);
    const span = Math.abs(course.center(z) + gap.side * course.halfWidth(z) - start);
    const height = Math.min(1.35 + (1 + Math.sin(z * 5)) * 1.3, span * 0.75);
    const base = foamPositions.length / 3;
    for (const t of [0, 0.25, 1]) {
      const x = start + gap.side * (-0.16 + span * (0.045 + t * 0.14));
      const width = (0.04 + 0.07 * (1 + Math.cos(z * 9))) * (1 - t);
      foamPositions.push(x, 0.08 - height * t * t, z - width, x, 0.08 - height * t * t, z + width);
    }
    foamIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const foam = new Mesh('cascading foam', scene);
  const streaks = new VertexData();
  streaks.positions = foamPositions; streaks.indices = foamIndices; streaks.applyToMesh(foam);
  const spray = scene.getMaterialByName('waterfall foam') ?? new StandardMaterial('waterfall foam', scene);
  if (spray instanceof StandardMaterial) {
    spray.disableLighting = true; spray.emissiveColor = Color3.FromHexString('#a6d9cd'); spray.backFaceCulling = false;
  }
  foam.material = spray;

  const crag = MeshBuilder.CreateIcoSphere('gorge outcrop', { radius: 1, subdivisions: 1, flat: true }, scene);
  const sandstone = scene.getMaterialByName('gorge sandstone') ?? new StandardMaterial('gorge sandstone', scene);
  if (sandstone instanceof StandardMaterial) {
    sandstone.diffuseColor = Color3.FromHexString('#ba836e'); sandstone.specularColor = Color3.Black();
  }
  crag.material = sandstone;
  for (let i = 0; i < 7; i++) {
    const z = gap.startZ + (gap.endZ - gap.startZ) * (0.2 + i * 0.1);
    const bankX = course.center(z) + gap.side * course.halfWidth(z);
    const lip = course.waterEdge(gap.side, z);
    const stone = i === 0 ? crag : crag.createInstance('gorge outcrop');
    const f = 0.38 + 0.32 * Math.sin(i * 2.8);
    stone.position.set(bankX + (lip - bankX) * f, -6.2 + Math.cos(i * 1.8), z);
    stone.scaling.set(1.05 + 0.3 * f, 1.8 + f, 1.4);
    stone.rotation.y = z;
  }
}
