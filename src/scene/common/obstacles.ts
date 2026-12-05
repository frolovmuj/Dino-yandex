import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { createSpikyRockModel } from '../spiky-rock-model.ts';
import { createCoralBarrier } from '../canyon-details.ts';
import type { CourseRuntime, BiomeId } from '../../levels/types.ts';
import { createBlowers } from './blowers.ts';

export function createObstacles(scene: Scene, course: CourseRuntime, biomeId: BiomeId) {
  const casters: AbstractMesh[] = [];
  const materials = new Map<string, StandardMaterial>();
  const mat = (color: string) => {
    let material = materials.get(color);
    if (!material) {
      const existing = scene.getMaterialByName(color);
      material = existing instanceof StandardMaterial ? existing : new StandardMaterial(color, scene);
      material.diffuseColor = Color3.FromHexString(color); material.specularColor = Color3.Black();
      materials.set(color, material);
    }
    return material;
  };
  const rockModels: { model: ReturnType<typeof createSpikyRockModel>; z: number }[] = [];
  course.rocks.forEach((rock, index) => {
    const model = createSpikyRockModel(scene, { spikes: 10 });
    const object = model.object;
    object.position.set(rock.x, 0, rock.z); object.rotation.y = Math.PI;
    object.computeWorldMatrix(true);
    let extent = 0;
    for (const mesh of object.getChildMeshes(false)) {
      if (mesh.name === 'spiky-shadow') {
        mesh.metadata = { biomeId, role: 'decoration', rockIndex: index };
        continue;
      }
      mesh.computeWorldMatrix(true);
      const bounds = mesh.getBoundingInfo().boundingBox;
      for (const x of [bounds.minimumWorld.x, bounds.maximumWorld.x]) for (const z of [bounds.minimumWorld.z, bounds.maximumWorld.z]) {
        extent = Math.max(extent, Math.hypot(x - rock.x, z - rock.z));
      }
      mesh.metadata = { biomeId, role: 'obstacle', rockIndex: index, physical: true };
      mesh.receiveShadows = true;
      casters.push(mesh);
    }
    if (!(extent > 0)) throw new Error(`Spiky rock ${index} has no measurable physical bounds`);
    // Leave a 12% margin for spike breathing and the body's slight rotational sway.
    object.scaling.setAll(rock.radius * 0.88 / extent);
    object.metadata = { biomeId, role: 'obstacle', rockIndex: index };
    rockModels.push({ model, z: rock.z });
  });
  const updateBlowers = createBlowers(scene, course, mat, casters);
  const gates = course.gates.map(gate => {
    const firstCaster = casters.length;
    const root = createCoralBarrier(scene, gate.x, gate.z, gate.halfLength, n => {
      const a = Math.sin(n * 127.1 + 43.7) * 43758.5453; return a - Math.floor(a);
    }, mat, casters);
    root.rotation.y = -gate.angleAt(0);
    root.metadata = { biomeId, role: 'obstacle', gate: true };
    for (const mesh of casters.slice(firstCaster)) mesh.metadata = root.metadata;
    return { gate, root };
  });
  return {
    casters,
    update(elapsed: number, dt = 0, courseZ = course.definition.startZ) {
      updateBlowers(elapsed);
      const steps = Math.max(1, Math.ceil(Math.min(0.075, Math.max(0, dt)) / 0.05));
      const h = Math.min(0.075, Math.max(0, dt)) / steps;
      for (const { model, z } of rockModels) {
        if (Math.abs(z - courseZ) > 55 || h === 0) continue;
        for (let i = 0; i < steps; i++) model.update(h);
      }
      for (const { gate, root } of gates) root.rotation.y = -gate.angleAt(elapsed);
    },
  };
}
