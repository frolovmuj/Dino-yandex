import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { createPopEffect } from '../src/scene/pop-effect.ts';

test('pop effect inflates, bursts, and restores the target for another run', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const rider = new TransformNode('test rider', scene);
  rider.scaling.setAll(0.52);
  const pop = createPopEffect(scene);
  pop.start(rider);
  assert.equal(pop.active, true);
  for (let i = 0; i < 5; i++) pop.update(0.05);
  assert.ok(rider.scaling.x > 0.52);
  assert.equal(rider.isEnabled(), false, 'the target hides when confetti bursts');
  assert.ok(scene.meshes.filter(mesh => mesh.name === 'pop-confetti').some(mesh => mesh.isEnabled()));
  for (let i = 0; i < 34; i++) pop.update(0.05);
  assert.equal(pop.done, true);
  pop.reset();
  assert.equal(rider.isEnabled(), true);
  assert.equal(rider.scaling.x, 0.52);
  assert.equal(pop.active, false);
  assert.equal(pop.done, false);
  scene.dispose(); engine.dispose();
});
