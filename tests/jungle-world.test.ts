import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createWorld } from '../src/scene/world.ts';
import { qualitySettings } from '../src/scene/look.ts';
import { JUNGLE_LEVEL } from '../src/levels/jungle.ts';

function jungleAt(quality: 'low' | 'high') {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const world = createWorld(scene, JUNGLE_LEVEL, qualitySettings(`?quality=${quality}`));
  return { engine, scene, world };
}

test('jungle world builds green terrain and its three signature decor families', () => {
  const { engine, scene, world } = jungleAt('high');
  const meshes = scene.meshes;
  assert.ok(meshes.some(mesh => mesh.metadata?.biomeId === 'jungle' && mesh.metadata?.role === 'terrain'), 'jungle terrain is tagged');
  for (const bank of meshes.filter(mesh => mesh.metadata?.biomeId === 'jungle' && mesh.metadata?.role === 'terrain')) {
    const positions = bank.getVerticesData('position')!;
    const profileCount = 13;
    const rows = positions.length / (profileCount * 3);
    const side = Math.sign(positions[0] - JUNGLE_LEVEL.course.center(positions[2]));
    for (let row = 0; row < rows; row++) for (let col = 0; col < profileCount - 1; col++) {
      const x0 = positions[(row * profileCount + col) * 3];
      const x1 = positions[(row * profileCount + col + 1) * 3];
      assert.ok(side * (x1 - x0) > 0, `${bank.name} profile does not fold at row ${row}, column ${col}`);
    }
    const normals = bank.getVerticesData('normal')!;
    const downward = Array.from({ length: normals.length / 3 }, (_, i) => normals[i * 3 + 1]).filter(y => y < -0.001).length;
    assert.equal(downward, 0, `${bank.name} has no downward-facing bank normals`);
  }
  for (const family of ['broadleaf tree', 'hanging liana', 'jungle lily pad']) {
    assert.ok(meshes.some(mesh => mesh.name.includes(family) && mesh.metadata?.biomeId === 'jungle' && mesh.metadata?.role === 'decoration'), `missing ${family}`);
  }
  assert.equal(meshes.some(mesh => /outcrop|fan palm|canyon wall|winter fir|snowy pine/i.test(mesh.name)), false, 'other biomes do not leak into jungle');
  assert.ok(world.casters.length > 0, 'the builder returns shadow casters');
  world.update(2.5, 2.5, false);
  const gate = scene.meshes.find(mesh => mesh.metadata?.gate === true);
  assert.ok(gate && Number.isFinite(gate.rotation.y), 'shared gate animation receives finite elapsed time');
  const pads = scene.meshes.filter(mesh => mesh.name.includes('jungle lily pad'));
  assert.ok(pads.length > 0);
  for (const pad of pads.slice(0, 5)) {
    pad.computeWorldMatrix(true);
    const bounds = pad.getBoundingInfo().boundingBox;
    assert.ok(bounds.maximumWorld.y - bounds.minimumWorld.y < 0.01, 'lily pads remain flat on the water plane');
  }
  scene.dispose(); engine.dispose();
});

test('low quality reduces jungle decoration while preserving course geometry', () => {
  const originalCourse = JSON.stringify(JUNGLE_LEVEL.course.definition);
  const low = jungleAt('low');
  const high = jungleAt('high');
  const lowDecoration = low.scene.meshes.filter(mesh => mesh.metadata?.biomeId === 'jungle' && mesh.metadata?.role === 'decoration').length;
  const highDecoration = high.scene.meshes.filter(mesh => mesh.metadata?.biomeId === 'jungle' && mesh.metadata?.role === 'decoration').length;
  assert.ok(lowDecoration < highDecoration, `expected low ${lowDecoration} < high ${highDecoration}`);
  assert.equal(JSON.stringify(JUNGLE_LEVEL.course.definition), originalCourse, 'quality does not mutate course data');
  low.scene.dispose(); low.engine.dispose(); high.scene.dispose(); high.engine.dispose();
});
