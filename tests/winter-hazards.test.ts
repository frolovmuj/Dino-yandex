import assert from 'node:assert/strict';
import test from 'node:test';
import { createCourse } from '../src/game/course.ts';
import { createGame, stepGame, FIXED_STEP, pauseGame, resumeGame } from '../src/game/simulation.ts';
import { hitsWinterHazard, iciclePose, touchesWinterCollider, winterColliders, WINTER_FRAME_SCALE, SAWMILL_SPEED } from '../src/game/winter-hazards.ts';
import { WINTER_LEVEL, DESERT_LEVEL } from '../src/levels/index.ts';
import { validateCourseLayout } from '../src/levels/validate-layout.ts';
import type { WinterHazardDefinition } from '../src/levels/types.ts';
const kinds = ['ice-press', 'icicle-arch', 'drift-ice', 'sawmill'] as const;
function fixture(kind: WinterHazardDefinition['kind']) {
  return createCourse({ id: 'winter', startZ: 4, checkpointZ: 70, finishZ: 140, length: 156,
    centerWaves: [], halfWidthBase: 7.8, halfWidthWave: { amplitude: 0, wavelength: 1 },
    currentSpeed: 1.05, rocks: [], gate: null, winterHazards: [{ kind, z: 40 }] });
}
const idle = { aimX: 0, aimZ: 1, thrust: false };

test('four winter hazards are authored, referenced, and outside checkpoint safety zones', () => {
  const d = WINTER_LEVEL.course.definition;
  assert.deepEqual(d.winterHazards!.map(h => h.kind), kinds);
  assert.deepEqual(validateCourseLayout(d), []);
  assert.equal(DESERT_LEVEL.course.definition.winterHazards, undefined);
  assert.ok(validateCourseLayout({ ...d, winterHazards: [{ ...d.winterHazards![0], z: 244 }] }).some(i => i.code === 'safety'));
  assert.ok(validateCourseLayout({ ...d, winterHazards: [{ ...d.winterHazards![0], phase: NaN }] }).some(i => i.code === 'finite'));
});

test('press has a genuine open channel and closes only on its visible jaws and teeth', () => {
  const h: WinterHazardDefinition = { kind: 'ice-press', z: 40 };
  assert.equal(hitsWinterHazard(h, 0, 0, 40, 1.15, 0), false);
  assert.equal(hitsWinterHazard(h, 0, 0, 40, 1.15, 3), true);
  assert.equal(hitsWinterHazard(h, 0, 0, 30, 1.15, 3), false);
});

test('icicle warning is safe and falling bodies become dangerous only at raft height', () => {
  const h: WinterHazardDefinition = { kind: 'icicle-arch', z: 40 };
  const x = -2.7 * WINTER_FRAME_SCALE;
  assert.equal(iciclePose(2, 0).warning, true);
  assert.equal(hitsWinterHazard(h, 0, x, 40, 0.1, 2), false);
  assert.equal(hitsWinterHazard(h, 0, x, 40, 0.1, 3.2), true);
  assert.equal(hitsWinterHazard(h, 0, x, 40, 0.1, 3.6), false);
});

test('sawmill has raised-paddle windows and no collision on the overhead shaft', () => {
  const h: WinterHazardDefinition = { kind: 'sawmill', z: 40 };
  assert.equal(hitsWinterHazard(h, 0, 0, 40, 1.15, 0), true);
  assert.equal(hitsWinterHazard(h, 0, 0, 40, 1.15, Math.PI/4/SAWMILL_SPEED), false);
});

for (const kind of kinds) test(`${kind}: collision, pause, respawn and local physics crossing`, () => {
  const course = fixture(kind);
  // Find a body point rather than testing only the collision helper.
  const collisionTime = kind === 'sawmill' ? 0 : 3.2;
  const body = winterColliders(kind, collisionTime).find(c => !('polygon' in c) || Math.abs(c.polygon.reduce((sum,p) => sum+p[0],0)/c.polygon.length) < 5)!;
  const point = 'polygon' in body ? body.polygon.reduce((s,p) => [s[0]+p[0]/body.polygon.length,s[1]+p[1]/body.polygon.length], [0,0]) : [body.x,body.z];
  assert.equal(touchesWinterCollider(point[0], point[1], 1.15, body), true);
  const hit = createGame(course); hit.phase = 'playing'; hit.elapsed = collisionTime; hit.x = point[0]; hit.z = 40+point[1];
  pauseGame(hit); const before = structuredClone(hit); stepGame(hit, idle, FIXED_STEP, course); assert.deepEqual(hit,before);
  resumeGame(hit); stepGame(hit,idle,FIXED_STEP,course); assert.equal(hit.respawns,1); assert.equal(hit.z,4);
  assert.equal(hit.lastRespawnCause, kind);
  // Isolated fixture only: initialize before the obstacle, then use stepGame inputs without teleports.
  let successes = 0;
  for (let phase = 0; phase < 8; phase += 0.25) {
    let crossed = false;
    for (const x of [0,-2,2,-4,4]) {
      const s = createGame(course); s.phase='playing'; s.z=29; s.x=x; s.vz=5; s.elapsed=phase;
      for (let frame=0; frame<120*12 && s.z<51 && !s.respawns; frame++) {
        stepGame(s,{ aimX:0, aimZ:1, thrust: s.vz<5 && s.fire.heat<0.7 }, FIXED_STEP, course);
      }
      if (!s.respawns && s.z>=51) { crossed=true; break; }
    }
    if (crossed) successes++;
  }
  assert.ok(successes >= 4, `${kind}: only ${successes}/32 entry phases have a local crossing`);
});

test('new encounters can be crossed in their authored river positions using only game inputs', () => {
  const course = WINTER_LEVEL.course;
  for (const hazard of course.definition.winterHazards!) {
    let crossed = false;
    for (let phase = 0; phase < 16 && !crossed; phase += 0.25) for (const offset of [0,-2,2,-3.5,3.5]) {
      const s = createGame(course); s.phase='playing'; s.z=hazard.z-11;
      s.x=course.center(s.z)+offset; s.vz=5; s.elapsed=phase;
      for (let frame=0; frame<1440 && s.z<hazard.z+11 && !s.respawns && s.crashTime===null; frame++) {
        const dx = course.center(s.z+3)+offset-s.x;
        const ax = Math.max(-4, Math.min(4, dx*2-s.vx));
        const az = 5-s.vz;
        stepGame(s,{ aimX:ax, aimZ:az, thrust: Math.hypot(ax,az)>0.5 && s.fire.heat<0.7 }, FIXED_STEP, course);
      }
      if (!s.respawns && s.crashTime===null && s.z>=hazard.z+11) { crossed=true; break; }
    }
    assert.ok(crossed, `${hazard.kind} has no input-only crossing in its authored river bend`);
  }
});
