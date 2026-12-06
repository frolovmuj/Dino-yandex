import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderState } from '../src/game/render-state.ts';
import { createGame, FIXED_STEP } from '../src/game/simulation.ts';
import { DESERT_LEVEL } from '../src/levels/desert.ts';

function fixture() {
  const state = createGame(DESERT_LEVEL.course); state.phase = 'playing';
  return { state, render: createRenderState() };
}

test('render interpolates position and course clock without mutating physics or allocating each frame', () => {
  const { state, render } = fixture(); render.capture(state);
  const x = state.x, z = state.z;
  state.x += 2; state.z += 4; state.elapsed += FIXED_STEP;
  const sampled = render.sample(state, FIXED_STEP / 2);
  assert.equal(sampled.x, x + 1); assert.equal(sampled.z, z + 2);
  assert.equal(sampled.elapsed, FIXED_STEP / 2);
  assert.equal(state.x, x + 2); assert.equal(state.z, z + 4);
  assert.equal(sampled.fire, state.fire, 'fire/input feedback is immediate, not interpolated');
  assert.equal(render.sample(state, FIXED_STEP / 3), sampled, 'one output object is reused');
});

test('constant-speed movement is smooth at 90 and 144 Hz, not quantized to 120 Hz', () => {
  for (const hz of [60, 90, 144, 165]) {
    const { state, render } = fixture();
    let accumulator = 0, lastZ = state.z;
    const deltas: number[] = [];
    for (let frame = 0; frame < hz; frame++) {
      accumulator += 1 / hz;
      while (accumulator >= FIXED_STEP) {
        render.capture(state); state.z += 7.2 * FIXED_STEP; state.elapsed += FIXED_STEP; accumulator -= FIXED_STEP;
      }
      const z = render.sample(state, accumulator).z;
      if (frame > 2) deltas.push(z - lastZ);
      lastZ = z;
    }
    assert.ok(Math.max(...deltas) - Math.min(...deltas) < 1e-10, `${hz} Hz has even position increments`);
  }
});

test('pause, restart, checkpoint returns and level changes snap instead of smearing teleports', () => {
  for (const change of [
    (s: ReturnType<typeof createGame>) => { s.phase = 'paused'; },
    (s: ReturnType<typeof createGame>) => { s.respawns++; s.z = 4; },
    (s: ReturnType<typeof createGame>) => { s.elapsed = 0; },
    (s: ReturnType<typeof createGame>) => { s.levelId = 'winter'; },
    (s: ReturnType<typeof createGame>) => { s.crashTime = 0; },
    (s: ReturnType<typeof createGame>) => { s.fallTime = 0; },
  ]) {
    const { state, render } = fixture(); state.elapsed = 10; state.z = 100;
    render.capture(state); state.z += 0.1; state.elapsed += FIXED_STEP; change(state);
    assert.equal(render.sample(state, 0).z, state.z);
  }
});

test('reset clears the previous run and interpolation clamps its fraction', () => {
  const { state, render } = fixture(); render.capture(state);
  const z = state.z; state.z += 1; state.elapsed += FIXED_STEP;
  assert.equal(render.sample(state, -1).z, z);
  assert.equal(render.sample(state, 1).z, z + 1);
  render.reset(); assert.equal(render.sample(state, 0).z, state.z);
});
