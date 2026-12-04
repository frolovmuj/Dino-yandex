import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime, BiomeId } from '../../levels/types.ts';

export function createMarkers(scene: Scene, course: CourseRuntime, biomeId: BiomeId = 'desert') {
  const materials = new Map<string, StandardMaterial>();
  const mat = (color: string) => {
    let material = materials.get(color);
    if (!material) {
      const existing = scene.getMaterialByName(color);
      material = existing instanceof StandardMaterial ? existing : new StandardMaterial(color, scene);
      material.diffuseColor = Color3.FromHexString(color); material.specularColor = Color3.Black(); materials.set(color, material);
    }
    return material;
  };
  const marker = (mesh: ReturnType<typeof MeshBuilder.CreateCylinder> | ReturnType<typeof MeshBuilder.CreateTorus> | ReturnType<typeof MeshBuilder.CreateSphere> | ReturnType<typeof MeshBuilder.CreateBox>) => {
    mesh.metadata = { biomeId, role: 'marker' }; return mesh;
  };
  const length = course.definition.finishZ;
  for (let z = 18; z < length; z += 23) {
    const center = course.center(z);
    for (const side of [-1, 1] as const) {
      const x = center + side * (course.halfWidth(z) - 0.55);
      if (side * (x - course.waterEdge(side, z)) > 0) continue;
      const buoy = marker(MeshBuilder.CreateCylinder('channel buoy', { diameterTop: 0.25, diameterBottom: 0.38, height: 0.6, tessellation: 10 }, scene));
      buoy.position.set(x, 0.27, z); buoy.material = mat(side === 1 ? '#e98a68' : '#fff2ca');
      const hoop = marker(MeshBuilder.CreateTorus('buoy stripe', { diameter: 0.31, thickness: 0.08, tessellation: 12 }, scene));
      hoop.position.set(x, 0.35, z); hoop.material = mat('#fff8e0');
    }
  }
  const flag = (z: number, color: string) => {
    for (const side of [-1, 1]) {
      const x = course.center(z) + side * (course.halfWidth(z) - 0.5);
      const pole = marker(MeshBuilder.CreateCylinder('finish pole', { diameter: 0.17, height: 5.2, tessellation: 8 }, scene));
      pole.position.set(x, 2.4, z); pole.material = mat('#fff0ca');
      const top = marker(MeshBuilder.CreateSphere('pole top', { diameter: 1, segments: 5 }, scene));
      top.position.set(x, 5.07, z); top.scaling.setAll(0.36); top.material = mat(color);
      const pennant = marker(MeshBuilder.CreateBox('flag pennant', { width: 1.4, height: 0.8, depth: 0.08 }, scene));
      pennant.position.set(x - side * 0.65, 4.4, z); pennant.material = mat(color);
    }
  };
  const checkpoints = course.checkpoints.map(z => {
    const ring = marker(MeshBuilder.CreateTorus('checkpoint ring', { diameter: 3.6, thickness: 0.13, tessellation: 48 }, scene));
    ring.position.set(course.center(z), 0.12, z); ring.material = mat('#ffe2a0');
    flag(z, '#efb85f');
    return ring;
  });
  flag(course.definition.finishZ, '#e99178');
  for (let i = -6; i <= 6; i++) {
    const tile = marker(MeshBuilder.CreateBox('finish checker', { width: 1.25, height: 0.025, depth: 1.1 }, scene));
    tile.position.set(course.center(course.definition.finishZ) + i * 1.25, 0.035, course.definition.finishZ); tile.material = mat(i % 2 ? '#fff2ce' : '#356e6b');
  }
  return {
    update(time: number, reachedZ: number) {
      for (const ring of checkpoints) {
        const reached = ring.position.z <= reachedZ;
        ring.scaling.setAll(reached ? 0.78 : 1 + Math.sin(time * 2) * 0.04);
        ring.visibility = reached ? 0.3 : 0.9;
      }
    },
  };
}
