import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, FIXED_STEP, startGame, stepGame } from '../src/game/simulation.ts';
import { LEVELS } from '../src/levels/index.ts';
import { findPairedGateAhead, planPairedGateCrossing } from '../scripts/lib/paired-gate-controller.mjs';

const course = LEVELS.find(level => level.id === 'desert')!.course;

function d7PairFixture(elapsed: number) {
  const state = createGame(course);
  startGame(state, course);
  state.elapsed = elapsed;
  state.z = 1473;
  state.x = course.center(state.z);
  state.vx = 0;
  state.vz = 1.8;
  state.checkpoint = true;
  state.respawnZ = 1444;
  return state;
}

function replay(state: ReturnType<typeof createGame>, trace: Parameters<typeof stepGame>[1][]) {
  const result = structuredClone(state);
  for (const input of trace) stepGame(result, input, FIXED_STEP, course);
  return result;
}

function assertCrossedPair(state: ReturnType<typeof createGame>, gateZ: number) {
  assert.ok(state.z > gateZ + 8, `expected z>${gateZ + 8}, got ${state.z}`);
  assert.equal(state.respawns, 0);
  assert.equal(state.crashTime, null);
  assert.equal(state.fallTime, null);
  assert.equal(state.phase, 'playing');
}

test('paired-gate rollout leaves live state unchanged and replays across three gate phases', () => {
  for (const elapsed of [0, 746.44, 1200]) {
    const state = d7PairFixture(elapsed);
    const before = structuredClone(state);
    const pair = findPairedGateAhead(course, state);
    assert.ok(pair, `expected paired gate at elapsed ${elapsed}`);

    const plan = planPairedGateCrossing(course, state, {
      held: state.fire.burning,
      releaseId: state.fire.releaseId,
      pwm: 0,
    });
    assert.ok(plan, `expected a plan at elapsed ${elapsed}`);
    assert.deepEqual(state, before, 'planning must not advance or mutate the live state');

    const result = replay(state, plan.trace);
    assertCrossedPair(result, pair.gateZ);
    assert.equal(result.z, plan.exitZ, 'replay must match the rollout exit position exactly');
    assert.ok(result.elapsed > state.elapsed, 'time advances only when the trace is replayed');
  }
});

test('paired-gate rollout preserves a hot initial penalty and replay exits after it cools', () => {
  const state = d7PairFixture(746.44);
  state.fire.heat = 1;
  state.fire.phase = 'penalty';
  state.fire.penaltyRemaining = 1;
  state.fire.burning = false;
  state.fire.intensity = 0;
  state.fire.releaseRequired = true;
  const before = structuredClone(state);
  const pair = findPairedGateAhead(course, state);
  assert.ok(pair);

  const plan = planPairedGateCrossing(course, state, {
    held: false,
    releaseId: state.fire.releaseId,
    pwm: 0,
  });
  assert.ok(plan, 'expected a plan despite the initial hot penalty');
  assert.deepEqual(state, before, 'planning must not reset heat or advance the live clock');

  const duringPenalty = structuredClone(state);
  for (const input of plan.trace.slice(0, 30)) stepGame(duringPenalty, input, FIXED_STEP, course);
  assert.equal(duringPenalty.fire.phase, 'penalty');
  assert.equal(duringPenalty.fire.heat, 1, 'heat remains full while the penalty is active');
  assert.ok(duringPenalty.elapsed > state.elapsed);

  const result = replay(state, plan.trace);
  assertCrossedPair(result, pair.gateZ);
  assert.equal(result.z, plan.exitZ, 'hot-state replay must match the rollout exactly');
  assert.ok(result.elapsed > state.elapsed);
});
