import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { RiverMaterialPlugin } from './water-material.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { BiomeLook } from '../biomes/types.ts';

export function createWater(scene: Scene, course: CourseRuntime, look: BiomeLook) {
  const length = course.definition.length;
  const COLS = 11, wp: number[] = [], we: number[] = [], wi: number[] = [];
  for (let z = -20, r = 0; z <= length + 30; z += 2, r++) {
    const c = course.center(z), w = course.halfWidth(z);
    for (let j = 0; j < COLS; j++) { const x = c + (j / (COLS - 1) * 2 - 1) * (w + 0.8); wp.push(x, 0, z); we.push(w - Math.abs(x - c)); }
    if (r) for (let j = 0; j < COLS - 1; j++) { const a = (r - 1) * COLS + j, b = r * COLS + j; wi.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const water = new Mesh('river', scene);
  { const vd = new VertexData(); vd.positions = wp; vd.indices = wi; vd.normals = wp.map((_, i) => i % 3 === 1 ? 1 : 0); vd.applyToMesh(water); water.setVerticesData('edge', we, false, 1); }
  const gateDefinition = course.definition.gate;
  const foamSources = [...course.rocks, ...(gateDefinition ? [{ x: course.center(gateDefinition.z), z: gateDefinition.z, radius: gateDefinition.radius + 0.22 }] : [])];
  const foamUniformValues = foamSources.length ? foamSources.flatMap(r => [r.x, r.z, r.radius]) : [];
  const waterMat = new StandardMaterial('river shader', scene);
  waterMat.diffuseColor = Color3.White(); waterMat.specularColor = Color3.Black();
  waterMat.backFaceCulling = false;
  const surface = new RiverMaterialPlugin(waterMat, look, foamUniformValues);
  water.material = waterMat; water.receiveShadows = true;

  return { update(time: number) { surface.time = time; } };
}
