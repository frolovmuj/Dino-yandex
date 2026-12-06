import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createCrabModel } from '../src/scene/crab-model.ts';
import { createPendulumTotemModel } from '../src/scene/pendulum-totem-model.ts';
import { createPendulumLogModel, createSwingMarks } from '../src/scene/pendulum-log-model.ts';
import { createGateBeamModel } from '../src/scene/gate-beam-model.ts';
import { createWorld } from '../src/scene/world.ts';
import { qualitySettings } from '../src/scene/look.ts';
import { DESERT_LEVEL } from '../src/levels/desert.ts';
import { WINTER_LEVEL } from '../src/levels/winter.ts';
import type { LevelDefinition } from '../src/levels/types.ts';

test('crab model keeps its hierarchy, animation hooks and per-scene materials', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const crab = createCrabModel(scene);
    assert.equal(crab.object.name, 'crab');
    assert.equal(crab.hitRadius, 1.2);

    const meshes = crab.object.getChildMeshes();
    assert.ok(meshes.length > 0);
    assert.ok(meshes.every(mesh => mesh.name.startsWith('crab-')));
    assert.ok(scene.getMeshByName('crab-shadow'));
    assert.ok(meshes.every(mesh => mesh.isPickable === false));

    assert.doesNotThrow(() => { crab.update(0.05, 1.5); crab.setLook(0.5); crab.hit(); });

    const firstMaterials = new Set(meshes.map(mesh => mesh.material));
    const second = createCrabModel(scene);
    for (const mesh of second.object.getChildMeshes()) {
      assert.ok(firstMaterials.has(mesh.material), `${mesh.name} should reuse the scene material`);
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('pendulum totem keeps its swing, marks and per-scene materials', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const totem = createPendulumTotemModel(scene, { length: 3.2, amplitude: 1.1 });
    assert.equal(totem.object.name, 'pendulum-totem');
    assert.equal(totem.hitHalfLength, 3.85);
    assert.equal(totem.amplitude, 1.1);

    const meshes = totem.object.getChildMeshes();
    assert.ok(meshes.length > 0);
    assert.ok(meshes.every(mesh => mesh.name.startsWith('pendulum-')));
    assert.ok(scene.getMeshByName('pendulum-shadow'));
    assert.ok(scene.getMeshByName('pendulum-mark'));
    assert.ok(meshes.every(mesh => mesh.isPickable === false));

    totem.update(0.05, 0.5);
    assert.equal(scene.getTransformNodeByName('pendulum-swing')!.rotation.y, 0.5);

    const firstMaterials = new Set(meshes.map(mesh => mesh.material));
    const second = createPendulumTotemModel(scene, { length: 3.2, amplitude: 1.1 });
    for (const mesh of second.object.getChildMeshes()) {
      assert.ok(firstMaterials.has(mesh.material), `${mesh.name} should reuse the scene material`);
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('gate beam re-lays its beam and follows the spin angle', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const beam = createGateBeamModel(scene, { halfLength: 5.2 });
    beam.setHalfLength(3.6);
    assert.equal(beam.halfLength, 3.6);
    const caps = beam.spin.getChildMeshes(false).filter(mesh => mesh.name === 'gate-cap');
    assert.equal(caps.length, 2);
    assert.deepEqual(caps.map(mesh => Number(mesh.position.x.toFixed(6))).sort((a, b) => a - b), [-3.15, 3.15]);
    beam.update(0.016, 1.2);
    assert.equal(beam.spin.rotation.y, 1.2);
    for (const mesh of scene.meshes) {
      assert.ok([mesh.position.x, mesh.position.y, mesh.position.z].every(Number.isFinite), `${mesh.name} has a finite position`);
      assert.ok(Number.isFinite(mesh.visibility), `${mesh.name} has a finite visibility`);
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('pendulum log hangs below its rig and follows the swing angle', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const log = createPendulumLogModel(scene, { halfLength: 3.85 });
    assert.equal(log.object.position.y, -3.85);
    log.update(0.016, 0.9);
    assert.equal(log.rig.rotation.z, 0.9);
    const marks = createSwingMarks(scene, { halfLength: 3.85, amplitude: 1.1 });
    const zoneMeshes = marks.getChildMeshes(false);
    assert.ok(zoneMeshes.length > 0);
    for (const mesh of zoneMeshes) {
      assert.ok(mesh.material, `${mesh.name} has a material`);
      assert.ok([mesh.position.x, mesh.position.y, mesh.position.z].every(Number.isFinite), `${mesh.name} has a finite position`);
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('winter reuses log and beam hazard models while desert keeps totems and coral', () => {
  const build = (level: LevelDefinition) => {
    const engine = new NullEngine(); const scene = new Scene(engine);
    createWorld(scene, level, qualitySettings('?quality=low'));
    return { engine, scene };
  };
  const winter = build(WINTER_LEVEL);
  try {
    const logBody = winter.scene.meshes.find(mesh => mesh.name.includes('pendulum-log-body'));
    assert.ok(logBody, 'winter builds the swinging log body');
    assert.equal(logBody.metadata?.role, 'obstacle');
    const gatePost = winter.scene.meshes.find(mesh => mesh.name.includes('gate-post'));
    assert.ok(gatePost, 'winter builds the gate post');
    assert.equal(gatePost.metadata?.role, 'obstacle');
    const zones = winter.scene.meshes.filter(mesh => mesh.name.startsWith('pendulum-zone-'));
    assert.ok(zones.length > 0, 'winter draws the swing zone marks');
    assert.ok(zones.every(mesh => mesh.metadata?.role === 'decoration'));
  } finally { winter.scene.dispose(); winter.engine.dispose(); }
  const desert = build(DESERT_LEVEL);
  try {
    assert.equal(desert.scene.meshes.some(mesh => mesh.name.includes('pendulum-log-body') || mesh.name.includes('gate-post')), false);
    assert.ok(desert.scene.meshes.some(mesh => mesh.name === 'coral beam'), 'desert keeps the coral barrier');
    assert.ok(desert.scene.transformNodes.some(node => node.name === 'pendulum-totem'), 'desert keeps the totem');
  } finally { desert.scene.dispose(); desert.engine.dispose(); }
});
