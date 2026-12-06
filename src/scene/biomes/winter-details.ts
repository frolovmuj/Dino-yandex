import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { QualitySettings } from '../look.ts';
import { createSantaModel } from '../santa-model.ts';
import { createHouseModel } from '../house-model.ts';

export function buildWinterDetails(scene: Scene, course: CourseRuntime, _quality: QualitySettings) {
  const casters: AbstractMesh[] = [];
  const rand = (seed: number) => {
    const value = Math.sin(seed * 127.1 + 43.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const edge = (side: number, z: number) => course.center(z) + side * course.halfWidth(z);
  const courseLength = course.definition.length;
  const courseZMin = Math.min(5, courseLength / 2), courseZMax = Math.max(courseZMin, courseLength - 5);
  const clampCourseZ = (z: number) => Math.max(courseZMin, Math.min(courseZMax, z));
  const bankHeight = (distance: number) => {
    if (distance < 5.6) return 0.06 + (distance - 0.3) / 5.3 * 0.99;
    if (distance < 8.8) return 1.05 + (distance - 5.6) / 3.2 * 0.63;
    if (distance < 13) return 1.68 + (distance - 8.8) / 4.2 * 0.72;
    return 2.4;
  };
  const houses: ReturnType<typeof createHouseModel>[] = [];
  const firstCabinZ = clampCourseZ(Math.min(31, courseLength * 0.12));
  const cabinSpacing = Math.max(1, Math.min(47, courseLength * 0.18));
  const cabinCount = Math.max(1, Math.floor(Math.max(0, courseZMax - firstCabinZ) / cabinSpacing) + 1);
  for (let index = 0; index < cabinCount; index++) {
    const seed = index * 97 + 700;
    const z = clampCourseZ(firstCabinZ + index * cabinSpacing + (rand(seed) - 0.5) * 10);
    const side = index % 2 ? 1 : -1, distance = 4.5 + rand(seed + 1) * 0.5;
    const house = createHouseModel(scene, { tree: index % 2 === 0 });
    house.object.position.set(edge(side, z) + side * distance, bankHeight(distance), z);
    house.object.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (const mesh of house.object.getChildMeshes(false)) {
      mesh.isPickable = false;
      mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'winter', role: 'decoration' };
      if (!mesh.name.includes('smoke') && !mesh.name.includes('bulb') && mesh.material && !mesh.material.needAlphaBlending() && !mesh.material.needAlphaTesting()) {
        mesh.receiveShadows = true; casters.push(mesh);
      }
    }
    houses.push(house);
  }

  // One stationary Santa beside the first cottage, facing the river.
  const cottage = houses[0].object;
  const santaZ = clampCourseZ(cottage.position.z - 4.2);
  const side = Math.sign(cottage.position.x - course.center(cottage.position.z));
  const distance = 3.5;
  const santa = createSantaModel(scene, { sack: true, wave: false });
  santa.object.position.set(edge(side, santaZ) + side * distance, bankHeight(distance), santaZ);
  santa.object.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  santa.object.scaling.setAll(0.55);
  santa.object.metadata = { biomeId: 'winter', role: 'decoration', landmark: 'cottage-santa' };
  for (const mesh of santa.object.getChildMeshes(false)) {
    mesh.isPickable = false;
    mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'winter', role: 'decoration' };
    if (mesh.name.startsWith('santa-') && mesh.name !== 'santa-shadow' && mesh.material &&
      !mesh.material.needAlphaBlending() && !mesh.material.needAlphaTesting()) {
      mesh.receiveShadows = true;
      casters.push(mesh);
    }
  }
  let previousTime = 0;

  return {
    casters,
    update(time: number, courseZ = course.definition.startZ) {
      const animationDt = Math.max(0, time - previousTime);
      previousTime = time;
      for (const house of houses) {
        if (Math.abs(house.object.position.z - courseZ) <= 100) house.update(animationDt);
      }
    },
  };
}
