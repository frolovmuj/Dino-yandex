import { createWinterHazards } from './winter-hazards.ts';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { createSpikyRockModel } from '../spiky-rock-model.ts';
import { createCrabModel } from '../crab-model.ts';
import { createPendulumTotemModel } from '../pendulum-totem-model.ts';
import { createPendulumLogModel, createSwingMarks } from '../pendulum-log-model.ts';
import { createHangingLogSupport } from './hanging-log-support.ts';
import { createGateBeamModel } from '../gate-beam-model.ts';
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
  const shuttles: { shuttle: CourseRuntime['shuttles'][number]; model: ReturnType<typeof createCrabModel> }[] = [];
  course.shuttles.forEach((shuttle, index) => {
    const model = createCrabModel(scene);
    const object = model.object;
    object.position.set(shuttle.xAt(0), 0, shuttle.z);
    object.rotation.y = Math.PI;
    if (shuttle.radius !== model.hitRadius) object.scaling.setAll(shuttle.radius / model.hitRadius);
    for (const mesh of object.getChildMeshes(false)) {
      if (mesh.name === 'crab-shadow') {
        mesh.metadata = { biomeId, role: 'decoration', shuttleIndex: index };
        continue;
      }
      mesh.metadata = { biomeId, role: 'obstacle', shuttleIndex: index, physical: true };
      mesh.receiveShadows = true;
      casters.push(mesh);
    }
    object.metadata = { biomeId, role: 'obstacle', shuttle: true, shuttleIndex: index };
    shuttles.push({ shuttle, model });
  });
  type PendulumSwing = { root: TransformNode; swing: (dt: number, angle: number) => void };
  const pendulums: { pendulum: CourseRuntime['pendulums'][number]; model: PendulumSwing }[] = [];
  course.pendulums.forEach((pendulum, index) => {
    let model: PendulumSwing;
    if (pendulum.motion === 'hanging-log') {
      const log = createPendulumLogModel(scene, { halfLength: pendulum.halfLength });
      log.rig.position.set(pendulum.x, pendulum.halfLength + 1.55, pendulum.z);
      if (biomeId === 'winter') {
        const support = createHangingLogSupport(scene, course, pendulum, index);
        for (const mesh of support.root.getChildMeshes(false)) casters.push(mesh);
      }
      const vine = MeshBuilder.CreateCylinder('pendulum-vine', {
        diameter: 0.07, height: pendulum.halfLength, tessellation: 8,
      }, scene);
      vine.parent = log.rig; vine.position.y = -pendulum.halfLength / 2; vine.material = mat('#2f5d3a');
      const marks = createSwingMarks(scene, { halfLength: pendulum.halfLength, amplitude: pendulum.amplitudeAngle });
      marks.position.set(pendulum.x, 0, pendulum.z);
      for (const mesh of marks.getChildMeshes(false)) {
        mesh.metadata = { biomeId, role: 'decoration', pendulumIndex: index };
      }
      log.update(0, -pendulum.angleAt(0));
      model = { root: log.rig, swing: log.update };
    } else {
      const length = Math.max(1.5, pendulum.halfLength - 0.65);
      const totem = createPendulumTotemModel(scene, { length, amplitude: pendulum.amplitudeAngle });
      const object = totem.object;
      object.position.set(pendulum.x, 0, pendulum.z);
      object.rotation.y = Math.PI;
      totem.update(0, -pendulum.angleAt(0));
      model = { root: object, swing: totem.update };
    }
    for (const mesh of model.root.getChildMeshes(false)) {
      if (mesh.name === 'pendulum-shadow' || mesh.name === 'pendulum-mark' ||
        mesh.name === 'pendulum-vine' || mesh.name.startsWith('pendulum-zone')) {
        mesh.metadata = { biomeId, role: 'decoration', pendulumIndex: index };
        continue;
      }
      mesh.metadata = { biomeId, role: 'obstacle', pendulumIndex: index, physical: true };
      mesh.receiveShadows = true;
      casters.push(mesh);
    }
    model.root.metadata = { biomeId, role: 'obstacle', pendulum: true, pendulumIndex: index };
    pendulums.push({ pendulum, model });
  });
  const updateWinterHazards = createWinterHazards(scene, course, casters);
  const updateBlowers = createBlowers(scene, course, mat, casters);
  const gates: { apply: (elapsed: number, dt: number, courseZ: number) => void }[] =
    course.gates.map(gate => {
      if (biomeId === 'winter') {
        const model = createGateBeamModel(scene, { halfLength: gate.halfLength });
        model.object.position.set(gate.x, 0, gate.z);
        model.update(0, -gate.angleAt(0));
        const metadata = { biomeId, role: 'obstacle', gate: true };
        model.object.metadata = metadata;
        for (const mesh of model.object.getChildMeshes(false)) {
          if (mesh.name.includes('gate-foam') || mesh.name.includes('gate-firefly')) {
            mesh.metadata = { biomeId, role: 'decoration' };
            continue;
          }
          mesh.metadata = { biomeId, role: 'obstacle', gate: true, physical: true };
          mesh.receiveShadows = true;
          casters.push(mesh);
        }
        return { apply: (elapsed, dt, courseZ) => {
          model.spin.rotation.y = -gate.angleAt(elapsed);
          if (Math.abs(gate.z - courseZ) <= 65 && dt > 0) model.update(dt, -gate.angleAt(elapsed));
        } };
      }
      const firstCaster = casters.length;
      const root = createCoralBarrier(scene, gate.x, gate.z, gate.halfLength, n => {
        const a = Math.sin(n * 127.1 + 43.7) * 43758.5453; return a - Math.floor(a);
      }, mat, casters);
      root.rotation.y = -gate.angleAt(0);
      root.metadata = { biomeId, role: 'obstacle', gate: true };
      for (const mesh of casters.slice(firstCaster)) mesh.metadata = root.metadata;
      return { apply: (elapsed: number) => { root.rotation.y = -gate.angleAt(elapsed); } };
    });
  return {
    casters,
    update(elapsed: number, dt = 0, courseZ = course.definition.startZ) {
      updateBlowers(elapsed);
      updateWinterHazards(elapsed, courseZ);
      const steps = Math.max(1, Math.ceil(Math.min(0.075, Math.max(0, dt)) / 0.05));
      const h = Math.min(0.075, Math.max(0, dt)) / steps;
      for (const { model, z } of rockModels) {
        if (Math.abs(z - courseZ) > 55 || h === 0) continue;
        for (let i = 0; i < steps; i++) model.update(h);
      }
      for (const { shuttle, model } of shuttles) {
        model.object.position.x = shuttle.xAt(elapsed);
        if (Math.abs(shuttle.z - courseZ) <= 65 && h > 0) {
          for (let i = 0; i < steps; i++) model.update(h, -shuttle.speedAt(elapsed));
        }
      }
      for (const { pendulum, model } of pendulums) {
        const angle = -pendulum.angleAt(elapsed);
        if (Math.abs(pendulum.z - courseZ) <= 75 && h > 0) {
          for (let i = 0; i < steps; i++) model.swing(h, angle);
        } else {
          model.swing(0, angle);
        }
      }
      for (const { apply } of gates) apply(elapsed, dt, courseZ);
    },
  };
}
