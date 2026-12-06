import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { RiverMaterialPlugin } from './water-material.ts';
import { partitionSurface } from './surface-chunks.ts';
import { createChasm } from './chasms.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { BiomeLook } from '../biomes/types.ts';

export function createWater(scene: Scene, course: CourseRuntime, look: BiomeLook) {
  const length = course.definition.length;
  const COLS = 11, wp: number[] = [], we: number[] = [], wi: number[] = [];
  const rowSet = new Set<number>();
  for (let z = -20; z <= length + 30; z += 2) rowSet.add(z);
  const gaps = course.definition.chasms ?? [];
  for (const gap of gaps) {
    const quarter = (gap.endZ - gap.startZ) / 4;
    for (const z of [gap.startZ, gap.startZ + quarter, gap.endZ - quarter, gap.endZ]) rowSet.add(z);
    for (let z = gap.startZ; z < gap.endZ; z += 0.5) rowSet.add(z);
  }
  const rows = [...rowSet].sort((a, b) => a - b);
  for (const gap of gaps) createChasm(scene, course, gap, rows.filter(z => z >= gap.startZ && z <= gap.endZ));
  for (const [r, z] of rows.entries()) {
    const gap = gaps.find(g => z >= g.startZ && z <= g.endZ);
    const left = course.waterEdge(-1, z), right = course.waterEdge(1, z);
    const from = gap?.side === -1 ? left : left - 0.8;
    const to = gap?.side === 1 ? right : right + 0.8;
    for (let j = 0; j < COLS; j++) {
      const x = from + (to - from) * j / (COLS - 1);
      wp.push(x, 0, z); we.push(Math.min(x - left, right - x));
    }
    if (r) for (let j = 0; j < COLS - 1; j++) { const a = (r - 1) * COLS + j, b = r * COLS + j; wi.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const water = new Mesh('river', scene);
  { const vd = new VertexData(); vd.positions = wp; vd.indices = wi; vd.normals = wp.map((_, i) => i % 3 === 1 ? 1 : 0); vd.applyToMesh(water); water.setVerticesData('edge', we, false, 1); }
  if (course.definition.id === 'desert') { partitionSurface(water); water.freezeWorldMatrix(); }
  const foamSources = [...course.rocks, ...course.gates.map(gate => ({ x: gate.x, z: gate.z, radius: gate.radius + 0.22 }))];
  foamSources.sort((a, b) => a.z - b.z);
  // Only the nearby stretch of river is visible. Keep the fragment shader cost bounded.
  const foamCount = Math.min(12, foamSources.length);
  const foamUniformValues = foamSources.slice(0, foamCount).flatMap(r => [r.x, r.z, r.radius]);
  const waterMat = new StandardMaterial('river shader', scene);
  waterMat.diffuseColor = Color3.White(); waterMat.specularColor = Color3.Black();
  waterMat.backFaceCulling = false;
  const surface = new RiverMaterialPlugin(waterMat, look, foamUniformValues);
  water.material = waterMat; water.receiveShadows = true;

  let first = 0;
  return { update(time: number, z = course.definition.startZ) {
    surface.time = time;
    let next = first;
    const focus = z + 14;
    while (next + foamCount < foamSources.length && focus * 2 > foamSources[next].z + foamSources[next + foamCount].z) next++;
    while (next > 0 && focus * 2 < foamSources[next - 1].z + foamSources[next + foamCount - 1].z) next--;
    if (next === first) return;
    first = next;
    for (let i = 0; i < foamCount; i++) {
      const rock = foamSources[first + i];
      foamUniformValues[i * 3] = rock.x; foamUniformValues[i * 3 + 1] = rock.z; foamUniformValues[i * 3 + 2] = rock.radius;
    }
  } };
}
