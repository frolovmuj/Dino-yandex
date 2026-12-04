import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createGame, FIXED_STEP, MAX_SPEED, startGame, stepGame } from '../src/game/simulation.ts';
import { LEVELS } from '../src/levels/index.ts';

const LIMIT_SECONDS = 1200;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const pointSegmentDistance = (px, pz, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const u = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - a.x - u * dx, pz - a.z - u * dz);
};

function corridorScore(course, state, targetX, targetZ) {
  let clearance = Infinity;
  for (let i = 1; i <= 18; i++) {
    const t = i / 18, x = state.x + (targetX - state.x) * t, z = state.z + (targetZ - state.z) * t;
    clearance = Math.min(clearance, x - course.waterEdge(-1, z) - state.radius,
      course.waterEdge(1, z) - x - state.radius);
  }
  for (const rock of course.rocks) {
    if (rock.z < state.z - 2 || rock.z > targetZ + 2) continue;
    clearance = Math.min(clearance,
      pointSegmentDistance(rock.x, rock.z, { x: state.x, z: state.z }, { x: targetX, z: targetZ }) - rock.radius - state.radius - 0.25);
  }
  return clearance - Math.abs(targetX - state.x) * 0.018;
}

function runRoute(level) {
  const course = level.course, definition = course.definition, state = createGame(course);
  startGame(state, course);
  let held = false, releaseId = 0, gateSide = null, activeGate, peakSpeed = 0;
  const flags = new Set();
  const gateRows = new Map();
  for (const gate of course.gates) {
    if (!gateRows.has(gate.z)) gateRows.set(gate.z, []);
    gateRows.get(gate.z).push(gate);
  }
  const maximumSteps = LIMIT_SECONDS / FIXED_STEP;
  for (let frame = 0; frame < maximumSteps && state.phase === 'playing'; frame++) {
    const targetZ = Math.min(definition.length - 2, state.z + 12);
    const crossingGap = definition.chasms?.some(gap => state.z >= gap.startZ && state.z <= gap.endZ);
    const gate = crossingGap ? undefined : course.gates.find(g => state.z >= g.z - 27 && state.z < g.z + 7);
    if (gate !== activeGate) { activeGate = gate; gateSide = null; }

    let targetX;
    if (gate && gateRows.get(gate.z).length === 2) {
      const [left, right] = gateRows.get(gate.z);
      targetX = (left.x + right.x) / 2;
    } else if (gate) {
      const safeOffset = gate.halfLength + gate.radius + state.radius + 0.35;
      if (gateSide === null) {
        const planningZ = Math.min(definition.length - 2, gate.z + 2);
        gateSide = [-1, 1].map(side => ({ side,
          score: corridorScore(course, state, gate.x + side * safeOffset, planningZ) }))
          .sort((a, b) => b.score - a.score)[0].side;
      }
      targetX = gate.x + gateSide * safeOffset;
      targetX = clamp(targetX, course.waterEdge(-1, targetZ) + state.radius + 0.1,
        course.waterEdge(1, targetZ) - state.radius - 0.1);
    } else {
      const offsets = [-5.5, -3, 0, 3, 5.5];
      targetX = offsets.map(offset => clamp(course.center(targetZ) + offset,
        course.center(targetZ) - course.halfWidth(targetZ) + state.radius + 0.2,
        course.center(targetZ) + course.halfWidth(targetZ) - state.radius - 0.2))
        .sort((a, b) => corridorScore(course, state, b, targetZ) - corridorScore(course, state, a, targetZ))[0];
    }

    const dx = targetX - state.x, dz = targetZ - state.z, distance = Math.hypot(dx, dz) || 1;
    const directionX = dx / distance, directionZ = dz / distance;
    const desiredSpeed = level.id === 'desert' ? 6.3 : 5.8;
    // Line up before entering a sweep. Correct lateral error while still upstream.
    const desiredVX = gate ? clamp(dx * 1.65, -4.8, 4.8) : directionX * desiredSpeed;
    const desiredVZ = gate ? desiredSpeed - Math.min(3, Math.abs(dx) * 0.7) : directionZ * desiredSpeed;
    const correctionX = desiredVX - state.vx, correctionZ = desiredVZ - state.vz;
    const correctionLength = Math.hypot(correctionX, correctionZ);
    const aimX = correctionLength > 0.25 ? correctionX / correctionLength : directionX;
    const aimZ = correctionLength > 0.25 ? correctionZ / correctionLength : directionZ;

    if (state.fire.phase === 'penalty' || (held && state.fire.heat >= 0.82)) {
      if (held) { held = false; releaseId++; }
    } else if (!held && !state.fire.releaseRequired && state.fire.heat <= 0.08 && correctionLength > 0.55) {
      held = true;
    }
    stepGame(state, { aimX, aimZ, thrust: held, releaseId }, FIXED_STEP, course);
    peakSpeed = Math.max(peakSpeed, Math.hypot(state.vx, state.vz));
    if (state.lastEvent === 'checkpoint') flags.add(state.respawnZ);
  }
  return { id: level.id, completed: state.phase === 'finished', elapsed: state.elapsed,
    z: state.z, finishZ: definition.finishZ, respawns: state.respawns, flags: [...flags], peakSpeed };
}

const results = LEVELS.map(runRoute);
const report = { method: 'Direct stepGame calls with fixed-step GameInput; no position writes or simulation teleports', limitSecondsPerMap: LIMIT_SECONDS, results };
await mkdir('artifacts/three-levels', { recursive: true });
await writeFile('artifacts/three-levels/physics-route.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
assert.ok(results.every(result => result.completed), 'all three physics routes finish without teleporting state');
assert.ok(results.every(result => result.peakSpeed <= MAX_SPEED + 1e-8), 'MAX_SPEED remains enforced across maps');
const canyon = results.find(result => result.id === 'desert');
assert.deepEqual(canyon.flags, LEVELS[0].course.checkpoints);
assert.ok(canyon.elapsed >= 300 && canyon.elapsed <= 420, 'canyon run meets the new five to seven minute target');
