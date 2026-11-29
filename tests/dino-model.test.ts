import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createDinoModel } from '../src/scene/dino-model.ts';
import { createDinosaur } from '../src/scene/dinosaur.ts';
import { createGame } from '../src/game/simulation.ts';
import { DESERT_LEVEL } from '../src/levels/index.ts';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';

test('ported user model preserves uneven eyes, purple party hat and segmented tail without adding a camera', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const dino = createDinoModel(scene);
    assert.equal(scene.cameras.length, 0);
    const left = scene.getMeshByName('dino-eye-left')!, right = scene.getMeshByName('dino-eye-right')!;
    assert.equal(left.scaling.x, 0.46); assert.equal(right.scaling.x, 0.3);
    assert.ok(scene.getMeshByName('dino-party-hat'));
    assert.equal(dino.object.getChildTransformNodes().filter(n => n.name.startsWith('dino-tail-segment-')).length, 6);
    const head = scene.getMeshByName('dino-skull')!;
    assert.equal(head.position.y, 2.7); assert.equal(head.scaling.x, 1.15);
  } finally { scene.dispose(); engine.dispose(); }
});
test('mouth attachment follows the head and jaw opens only for breathing or ash', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const dino = createDinoModel(scene); const jaw = scene.getTransformNodeByName('dino-jaw')!;
    dino.update(0, 0); const closed = jaw.rotation.x;
    dino.update(0.05, 1); assert.ok(jaw.rotation.x > closed);
    assert.equal(dino.mouth.parent?.name, 'dino-head');
    for (let i = 0; i < 40; i++) dino.update(0.05, 0);
    assert.ok(jaw.rotation.x < 0.01);
  } finally { scene.dispose(); engine.dispose(); }
});
test('an abrupt turn while firing keeps mouth direction opposite the acceleration', () => {
  const engine = new NullEngine(); const scene = new Scene(engine);
  try {
    const actor = createDinosaur(scene), state = createGame(DESERT_LEVEL.course); state.fire.intensity = 1;
    actor.update(state, true, 1 / 60, 0);
    state.aimZ = -1; actor.update(state, true, 1 / 60, 1 / 60);
    const mouth = scene.getTransformNodeByName('dino-mouth-emitter')!;
    mouth.computeWorldMatrix(true);
    const forward = Vector3.TransformNormal(Vector3.Forward(), mouth.getWorldMatrix()).normalize();
    assert.ok(forward.x * state.aimX + forward.z * state.aimZ < -0.98);
  } finally { scene.dispose(); engine.dispose(); }
});
