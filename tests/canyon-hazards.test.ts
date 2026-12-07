import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, FIXED_STEP, pauseGame, resumeGame, startGame, stepGame } from '../src/game/simulation.ts';
import { createCourse } from '../src/game/course.ts';
import { DESERT_LEVEL, WINTER_LEVEL } from '../src/levels/index.ts';

const course = DESERT_LEVEL.course;
const idle = { aimX: 0, aimZ: 1, thrust: false };

test('the first crosswind teaches steering on open water and the stronger wind blows toward a drop', () => {
  const practice = course.definition.blowers![0], final = course.definition.blowers!.at(-1)!;
  const firstGap = course.definition.chasms![0], lastGap = course.definition.chasms!.at(-1)!;
  assert.ok(practice.z + practice.halfSpan < firstGap.startZ);
  assert.ok(firstGap.endZ < course.definition.checkpointZ);
  assert.ok(course.definition.gate!.z < lastGap.startZ);
  assert.ok(final.z > lastGap.startZ && final.z < lastGap.endZ);
  assert.ok(Math.abs(final.acceleration) > Math.abs(practice.acceleration));
  assert.equal(Math.sign(final.acceleration), lastGap.side);
  for (const fan of [practice, final]) {
    const windCourse = createCourse({ ...course.definition, rocks: [], gate: null, additionalGates: [], chasms: [], encounters: [] });
    const state = createGame(windCourse);
    startGame(state, windCourse);
    state.z = fan.z;
    state.x = course.center(fan.z) - Math.sign(fan.acceleration) * 4;
    for (let frame = 0; frame < 60; frame++) stepGame(state, idle, FIXED_STEP, windCourse);
    assert.ok(state.vx * Math.sign(fan.acceleration) > 0.5);
    assert.equal(course.windAt(fan.z - fan.halfSpan - 0.1), 0);
  }
});

test('crossing each lip drops the raft and returns it once to the last safe start', () => {
  for (const gap of course.definition.chasms!) {
    const state = createGame(course);
    startGame(state, course);
    state.z = (gap.startZ + gap.endZ) / 2;
    state.checkpoint = state.z > course.definition.checkpointZ;
    const edge = course.waterEdge(gap.side, state.z);
    state.x = edge - gap.side * 0.2;
    stepGame(state, idle, FIXED_STEP, course);
    assert.equal(state.fallTime, null, 'the raft stays afloat while its center is supported');
    state.x = edge + gap.side * 0.2;
    stepGame(state, idle, FIXED_STEP, course);
    assert.equal(state.fallTime, 0);
    pauseGame(state);
    const paused = structuredClone(state);
    stepGame(state, idle, 0.075, course);
    assert.deepEqual(state, paused);
    resumeGame(state);
    for (let frame = 0; frame < 120 && !state.respawns; frame++) stepGame(state, idle, FIXED_STEP, course);
    assert.equal(state.respawns, 1);
    assert.equal(state.lastRespawnCause, 'fall');
    assert.equal(state.fallTime, null);
    const lastFlag = course.checkpoints.filter(z => z <= gap.startZ).at(-1);
    assert.equal(state.z, lastFlag ?? course.definition.startZ);
    assert.equal(state.vx, 0);
  }
});

test('a straight final approach is blown over the edge and countersteering clears it', () => {
  const gap = course.definition.chasms!.at(-1)!;
  const fan = course.definition.blowers!.at(-1)!;
  for (const steer of [0, -0.55]) {
    const state = createGame(course);
    startGame(state, course);
    state.checkpoint = true;
    state.z = gap.startZ - 1;
    state.x = course.center(state.z) - 4;
    state.vz = 4.2;
    for (let frame = 0; frame < 1200 && state.z < gap.endZ && !state.respawns; frame++) {
      const aimX = state.z < fan.z + fan.halfSpan ? steer : 0;
      stepGame(state, { aimX, aimZ: 1, thrust: true }, FIXED_STEP, course);
    }
    if (steer === 0) assert.equal(state.respawns, 1);
    else {
      assert.equal(state.respawns, 0);
      assert.ok(state.z >= gap.endZ);
    }
  }
});

test('winter wind stays bounded and its open banks remain full width', () => {
  const other = WINTER_LEVEL.course;
  assert.ok(other.definition.blowers!.length > 0);
  for (let z = 0; z < other.definition.length; z += 1) {
    assert.ok(Math.abs(other.windAt(z)) <= 6.15);
    const gap = other.definition.chasms!.some(item => z > item.startZ && z < item.endZ);
    if (!gap) for (const side of [-1, 1] as const) {
      assert.equal(other.waterEdge(side, z), other.center(z) + side * other.halfWidth(z));
    }
  }
});

test('paired gates spin in opposite directions and the last opening needs timing', () => {
  const pairs = course.gates.filter((gate, i) => course.gates[i + 1]?.z === gate.z);
  assert.ok(pairs.length >= 6);
  const left = pairs.at(-1)!;
  const right = course.gates[course.gates.indexOf(left) + 1];
  assert.ok(left.x < course.center(left.z) && right.x > course.center(left.z));
  assert.ok(left.angleAt(1) > left.angleAt(0) && right.angleAt(1) < right.angleAt(0));
  const flag = course.checkpoints.filter(z => z < left.z).at(-1)!;
  for (const [angle, blocked] of [[Math.PI, true], [Math.PI / 2, false]] as const) {
    const state = createGame(course);
    startGame(state, course);
    state.z = flag;
    state.x = course.center(flag);
    stepGame(state, idle, FIXED_STEP, course);
    assert.equal(state.respawnZ, flag);
    state.x = (left.x + right.x) / 2;
    state.z = left.z;
    state.elapsed = (angle - (left.phase ?? 0)) / left.angularSpeed - FIXED_STEP;
    stepGame(state, idle, FIXED_STEP, course);
    assert.equal(state.respawns, blocked ? 1 : 0);
    if (blocked) assert.equal(state.z, flag);
  }
});

test('patrol crabs, swinging totems, pulsing wind, and fast water affect simulation', () => {
  assert.ok(course.shuttles.length >= 10);
  assert.ok(course.pendulums.length >= 6);
  assert.ok(course.definition.blowers!.some(blower => blower.pulse !== undefined));
  assert.ok((course.definition.currentZones?.length ?? 0) >= 5);

  const crab = course.shuttles[0]!;
  const crabState = createGame(course);
  startGame(crabState, course);
  crabState.z = crab.z;
  crabState.x = crab.xAt(0);
  stepGame(crabState, idle, FIXED_STEP, course);
  assert.equal(crabState.respawns, 1, 'colliding with a patrol crab respawns the raft');
  assert.equal(crabState.lastRespawnCause, 'crab');

  const totem = course.pendulums[0]!;
  const segment = totem.segmentAt(0);
  const pendulumState = createGame(course);
  startGame(pendulumState, course);
  pendulumState.x = (segment.ax + segment.bx) / 2;
  pendulumState.z = (segment.az + segment.bz) / 2;
  stepGame(pendulumState, idle, FIXED_STEP, course);
  assert.equal(pendulumState.respawns, 1, 'colliding with a swinging totem respawns the raft');
  assert.equal(pendulumState.lastRespawnCause, 'pendulum');

  const blowerIndex = course.definition.blowers!.findIndex(blower => blower.pulse !== undefined);
  const blower = course.definition.blowers![blowerIndex]!;
  assert.notEqual(course.blowerFactorAt(blowerIndex, 0), course.blowerFactorAt(blowerIndex, blower.pulse!.period / 4));

  const zone = course.definition.currentZones![0]!;
  assert.ok(course.currentAt(zone.startZ + 8) > course.definition.currentSpeed);
  const currentState = createGame(course);
  startGame(currentState, course);
  currentState.z = zone.startZ + 8;
  currentState.vz = course.definition.currentSpeed;
  stepGame(currentState, idle, FIXED_STEP, course);
  assert.ok(currentState.vz > course.definition.currentSpeed, 'fast water accelerates forward motion');
});
