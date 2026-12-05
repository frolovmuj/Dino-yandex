import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createGame, FIXED_STEP, MAX_SPEED, startGame, stepGame } from '../src/game/simulation.ts';
import { LEVELS } from '../src/levels/index.ts';
import { findPairedGateAhead, planPairedGateCrossing } from './lib/paired-gate-controller.mjs';

const LIMIT_SECONDS = 1200;
const DESERT_ROUTE_BUDGET = 1800;
const DESERT_LIMIT_SECONDS = process.env.ROUTE_SMOKE ? Number(process.env.ROUTE_SMOKE) : DESERT_ROUTE_BUDGET;
if (process.env.ROUTE_START_Z && !process.env.ROUTE_SMOKE) throw new Error('ROUTE_START_Z is allowed only with ROUTE_SMOKE for local fixtures');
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

const X_STEP = 0.5, Z_STEP = 2, PLAN_LAYERS = 22;
function planRoute(course, state) {
  const mazeAhead = course.definition.encounters?.some(encounter => encounter.enterZ <= state.z + PLAN_LAYERS * Z_STEP && encounter.exitZ >= state.z &&
    encounter.hazardIds.some(id => id.includes('pocketMaze-') || id.includes('zigzagMaze-') || id.includes('finaleMaze-'))) ?? false;
  const localRocks = course.rocks.filter(rock => rock.z >= state.z - 4 && rock.z <= state.z + PLAN_LAYERS * Z_STEP + 4);
  const localGates = course.gates.filter(gate => gate.z >= state.z - 10 && gate.z <= state.z + 20 &&
    course.gates.some(other => other !== gate && Math.abs(other.z - gate.z) < 1e-6));
  const localSingles = course.gates.filter(gate => gate.z >= state.z - 10 && gate.z <= state.z + PLAN_LAYERS * Z_STEP + 10 &&
    !course.gates.some(other => other !== gate && Math.abs(other.z - gate.z) < 1e-6));
  const gateClear = (x, z, arrival) => localGates.every(gate => {
    if (localSingles.includes(gate)) return true;
    if (Math.abs(z - gate.z) > gate.halfLength + gate.radius + state.radius) return true;
    const segment = gate.segmentAt(arrival);
    return pointSegmentDistance(x, z, { x: segment.ax, z: segment.az }, { x: segment.bx, z: segment.bz }) >= gate.radius + state.radius + 0.4;
  });
  const singleGateClear = (x, z) => localSingles.every(gate =>
    Math.hypot(x - gate.x, z - gate.z) >= gate.halfLength + gate.radius + state.radius + 0.4);
  const rows = [];
  for (let layer = 1; layer <= PLAN_LAYERS; layer++) {
    const z = Math.min(course.definition.length - 1.3, state.z + layer * Z_STEP);
    const nodes = [];
    for (let offset = -7; offset <= 7.001; offset += X_STEP) {
      const x = course.center(z) + offset;
      if (x < course.waterEdge(-1, z) + state.radius + 0.15 || x > course.waterEdge(1, z) - state.radius - 0.15) continue;
      if (localRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + state.radius + 0.6)) continue;
      const arrival = state.elapsed + (z - state.z) / Math.max(1.8, state.vz);
      if (!gateClear(x, z, arrival) || !singleGateClear(x, z)) continue;
      nodes.push({ x, z, cost: Infinity, parent: -1 });
    }
    if (!nodes.length) return null;
    const previous = rows.at(-1);
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!previous) {
        const dx = node.x - state.x;
        if (Math.abs(dx) > (mazeAhead ? 4.5 : Z_STEP * 1.25)) continue;
        const samples = Math.ceil(Z_STEP / 0.25);
        let clear = true;
        for (let s = 1; s <= samples && clear; s++) {
          const t = s / samples, x = state.x + dx * t, z = state.z + (node.z - state.z) * t;
          clear = x >= course.waterEdge(-1, z) + state.radius + 0.1 && x <= course.waterEdge(1, z) - state.radius - 0.1 &&
            !localRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + state.radius + 0.6);
          if (clear) clear = gateClear(x, z, state.elapsed + (z - state.z) / Math.max(1.8, state.vz));
          if (clear) clear = singleGateClear(x, z);
        }
        if (clear) node.cost = dx * dx * 0.15 + Math.abs(node.x - course.center(node.z)) * 0.02;
      } else {
        for (let p = 0; p < previous.length; p++) {
          const old = previous[p], dx = node.x - old.x;
          if (!Number.isFinite(old.cost) || Math.abs(dx) > (mazeAhead ? 4.5 : 2.7)) continue;
          const samples = Math.ceil(Z_STEP / 0.25);
          let clear = true;
          for (let s = 1; s <= samples && clear; s++) {
            const t = s / samples, x = old.x + dx * t, z = old.z + Z_STEP * t;
            clear = x >= course.waterEdge(-1, z) + state.radius + 0.1 && x <= course.waterEdge(1, z) - state.radius - 0.1 &&
              !localRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + state.radius + 0.6);
            if (clear) clear = gateClear(x, z, state.elapsed + (z - state.z) / Math.max(1.8, state.vz));
            if (clear) clear = singleGateClear(x, z);
          }
          if (!clear) continue;
          const cost = old.cost + dx * dx + Math.abs(node.x - course.center(node.z)) * 0.008;
          if (cost < node.cost) { node.cost = cost; node.parent = p; }
        }
      }
    }
    if (!nodes.some(node => Number.isFinite(node.cost))) return null;
    rows.push(nodes);
  }
  let index = rows.at(-1).reduce((best, node, i, all) => node.cost < all[best].cost ? i : best, 0);
  const path = [];
  for (let layer = rows.length - 1; layer >= 0; layer--) {
    const node = rows[layer][index];
    path.push({ x: node.x, z: node.z });
    index = node.parent;
  }
  return path.reverse();
}

function runLegacyRoute(level) {
  const course = level.course, definition = course.definition, state = createGame(course);
  startGame(state, course);
  let held = false, releaseId = 0, gateSide = null, activeGate, peakSpeed = 0;
  const flags = new Set(), gateRows = new Map();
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
      const [left, right] = gateRows.get(gate.z); targetX = (left.x + right.x) / 2;
    } else if (gate) {
      const safeOffset = gate.halfLength + gate.radius + state.radius + 0.35;
      if (gateSide === null) {
        const planningZ = Math.min(definition.length - 2, gate.z + 2);
        gateSide = [-1, 1].map(side => ({ side, score: corridorScore(course, state, gate.x + side * safeOffset, planningZ) }))
          .sort((a, b) => b.score - a.score)[0].side;
      }
      targetX = clamp(gate.x + gateSide * safeOffset, course.waterEdge(-1, targetZ) + state.radius + 0.1,
        course.waterEdge(1, targetZ) - state.radius - 0.1);
    } else {
      targetX = [-5.5, -3, 0, 3, 5.5].map(offset => clamp(course.center(targetZ) + offset,
        course.center(targetZ) - course.halfWidth(targetZ) + state.radius + 0.2,
        course.center(targetZ) + course.halfWidth(targetZ) - state.radius - 0.2))
        .sort((a, b) => corridorScore(course, state, b, targetZ) - corridorScore(course, state, a, targetZ))[0];
    }
    const dx = targetX - state.x, dz = targetZ - state.z, distance = Math.hypot(dx, dz) || 1;
    const directionX = dx / distance, directionZ = dz / distance, desiredSpeed = 5.8;
    const desiredVX = gate ? clamp(dx * 1.65, -4.8, 4.8) : directionX * desiredSpeed;
    const desiredVZ = gate ? desiredSpeed - Math.min(3, Math.abs(dx) * 0.7) : directionZ * desiredSpeed;
    const correctionX = desiredVX - state.vx, correctionZ = desiredVZ - state.vz;
    const correctionLength = Math.hypot(correctionX, correctionZ);
    const aimX = correctionLength > 0.25 ? correctionX / correctionLength : directionX;
    const aimZ = correctionLength > 0.25 ? correctionZ / correctionLength : directionZ;
    if (state.fire.phase === 'penalty' || (held && state.fire.heat >= 0.82)) {
      if (held) { held = false; releaseId++; }
    } else if (!held && !state.fire.releaseRequired && state.fire.heat <= 0.08 && correctionLength > 0.55) held = true;
    stepGame(state, { aimX, aimZ, thrust: held, releaseId }, FIXED_STEP, course);
    peakSpeed = Math.max(peakSpeed, Math.hypot(state.vx, state.vz));
    if (state.lastEvent === 'checkpoint') flags.add(state.respawnZ);
  }
  return { id: level.id, completed: state.phase === 'finished', elapsed: state.elapsed, z: state.z,
    finishZ: definition.finishZ, respawns: state.respawns, flags: [...flags], peakSpeed };
}

function runRoute(level) {
  if (level.id !== 'desert') return runLegacyRoute(level);
  const course = level.course, definition = course.definition, state = createGame(course);
  startGame(state, course);
  let held = false, releaseId = 0, pwm = 0, peakSpeed = 0, path = null;
  let pairReplay = null, pairReplayIndex = 0;
  // Optional checkpoint fixture for local control diagnosis; never used by the full-route check.
  if (process.env.ROUTE_START_Z) {
    state.z = Number(process.env.ROUTE_START_Z); state.x = course.center(state.z);
    state.checkpoint = state.z > definition.startZ; state.respawnZ = state.z;
    state.elapsed = Number(process.env.ROUTE_START_ELAPSED ?? 0);
  }
  const flags = new Set();
  let routeOrigin = null, plannerMisses = 0;
  const failurePositions = [], checkpointTimes = [];
  const retriesAtCheckpoint = new Map();
  let retryPause = 0;
  const maximumSteps = DESERT_LIMIT_SECONDS / FIXED_STEP;
  for (let frame = 0; frame < maximumSteps && state.phase === 'playing'; frame++) {
    if (retryPause > 0) {
      if (held) { held = false; releaseId++; }
      retryPause = Math.max(0, retryPause - FIXED_STEP);
      stepGame(state, { aimX: 0, aimZ: 1, thrust: false, releaseId }, FIXED_STEP, course);
      continue;
    }
    const inMaze = definition.encounters?.some(encounter => state.z >= encounter.enterZ - 8 && state.z <= encounter.exitZ &&
      encounter.hazardIds.some(id => id.includes('pocketMaze-') || id.includes('zigzagMaze-') || id.includes('finaleMaze-'))) ?? false;
    if (!pairReplay) {
      const upcomingPair = findPairedGateAhead(course, state);
      if (upcomingPair) {
        const plan = planPairedGateCrossing(course, state, { held, releaseId, pwm });
        if (plan) {
          pairReplay = plan;
          pairReplayIndex = 0;
          if (process.env.ROUTE_DEBUG === '1') console.log(JSON.stringify({ event: 'pair-plan', gateZ: upcomingPair.gateZ,
            waitSeconds: plan.waitSeconds, speed: plan.speed, frames: plan.trace.length, exitZ: plan.exitZ }));
        }
      }
    }
    if (pairReplay) {
      const eventId = state.eventId, before = { x: state.x, z: state.z };
      stepGame(state, pairReplay.trace[pairReplayIndex++], FIXED_STEP, course);
      peakSpeed = Math.max(peakSpeed, Math.hypot(state.vx, state.vz));
      if (state.lastEvent === 'checkpoint' && !flags.has(state.respawnZ)) {
        flags.add(state.respawnZ); checkpointTimes.push({ z: state.respawnZ, elapsed: Number(state.elapsed.toFixed(2)) });
      }
      if (state.eventId !== eventId && state.lastEvent === 'respawn') {
        failurePositions.push({ at: Number(state.elapsed.toFixed(2)), x: Number(before.x.toFixed(2)), z: Number(before.z.toFixed(2)), checkpoint: state.respawnZ });
        if (process.env.ROUTE_EVENTS === '1') console.log(JSON.stringify({ event: 'respawn', at: state.elapsed.toFixed(2), z: before.z.toFixed(2), checkpoint: state.respawnZ, pairReplay: true }));
        const retry = (retriesAtCheckpoint.get(state.respawnZ) ?? 0) + 1;
        retriesAtCheckpoint.set(state.respawnZ, retry);
        retryPause = 0.2 + 0.37 * (retry % 5);
        pairReplay = null; path = null; routeOrigin = null; pwm = 0;
        if (held) { held = false; releaseId++; }
      } else if (pairReplayIndex >= pairReplay.trace.length) {
        held = pairReplay.control.held;
        releaseId = pairReplay.control.releaseId;
        pwm = pairReplay.control.pwm;
        pairReplay = null; path = null; routeOrigin = null;
        if (process.env.ROUTE_DEBUG === '1') console.log(JSON.stringify({ event: 'pair-replay-complete', z: state.z.toFixed(2), gateZ: findPairedGateAhead(course, { ...state, z: state.z - 0.01 })?.gateZ ?? null }));
      }
      if (state.crashTime !== null || state.fallTime !== null) { pairReplay = null; path = null; routeOrigin = null; }
      continue;
    }
    if ((!inMaze && frame % 15 === 0) || !path?.length || path.at(-1).z < state.z + 8) {
      const next = planRoute(course, state);
      if (next) { path = next; routeOrigin = { x: state.x, z: state.z }; plannerMisses = 0; }
      else plannerMisses++;
    }
    if (!path?.length) {
      const eventId = state.eventId, before = { x: state.x, z: state.z };
      if (held) releaseId++;
      held = false;
      stepGame(state, { aimX: -state.vx, aimZ: -state.vz, thrust: false, releaseId }, FIXED_STEP, course);
      if (state.eventId !== eventId && state.lastEvent === 'respawn') {
        failurePositions.push({ at: Number(state.elapsed.toFixed(2)), x: Number(before.x.toFixed(2)), z: Number(before.z.toFixed(2)), checkpoint: state.respawnZ });
        if (process.env.ROUTE_EVENTS === '1') console.log(JSON.stringify({ event: 'respawn', at: state.elapsed.toFixed(2), z: before.z.toFixed(2), checkpoint: state.respawnZ, noPath: true }));
        const retry = (retriesAtCheckpoint.get(state.respawnZ) ?? 0) + 1;
        retriesAtCheckpoint.set(state.respawnZ, retry);
        retryPause = 0.2 + 0.37 * (retry % 5);
      }
      continue;
    }
    const pointAt = z => {
      if (z <= path[0].z) return routeOrigin.x + (path[0].x - routeOrigin.x) * clamp((z - routeOrigin.z) / (path[0].z - routeOrigin.z), 0, 1);
      for (let i = 1; i < path.length; i++) if (path[i].z >= z) {
        const a = path[i - 1], b = path[i], t = (z - a.z) / (b.z - a.z);
        return a.x + (b.x - a.x) * t;
      }
      return path.at(-1).x;
    };
    const lookahead = inMaze ? 8 : 4;
    const targetX = pointAt(state.z + lookahead), previousX = pointAt(state.z + lookahead - 2);
    const slope = (targetX - previousX) / 2;
    const nearbyRock = course.rocks.some(rock => rock.z >= state.z - 5 && rock.z <= state.z + 25);
    const nearbyGate = course.gates.some(gate => Math.abs(gate.z - state.z) <= 30);
    const strongWind = Math.max(Math.abs(course.windAt(state.z)), Math.abs(course.windAt(state.z + 6))) > 4.5;
    const desiredVZ = inMaze ? (Math.abs(targetX - state.x) > 2.5 ? 0.6 : 1.0) : strongWind ? 1.0 : nearbyRock || nearbyGate ? 1.8 : 5.5;
    const desiredVX = inMaze
      ? clamp((pointAt(state.z + 1) - state.x) * desiredVZ, -4.8, 4.8)
      : clamp(slope * desiredVZ + (pointAt(state.z + 1) - state.x) * 1.5, -4.8, 4.8);
    const distance = Math.hypot(targetX - state.x, 4) || 1;
    const directionX = (targetX - state.x) / distance, directionZ = 4 / distance;
    const correctionX = 3.5 * (desiredVX - state.vx) + 0.52 * state.vx - course.windAt(state.z);
    const correctionZ = 3.5 * (desiredVZ - state.vz) + 0.52 * (state.vz - definition.currentSpeed);
    const correctionLength = Math.hypot(correctionX, correctionZ);
    const aimX = correctionLength > 0.25 ? correctionX / correctionLength : directionX;
    const aimZ = correctionLength > 0.25 ? correctionZ / correctionLength : directionZ;

    const duty = correctionLength > 0.25 ? clamp(correctionLength / 6.8, 0, 0.98) : 0;
    pwm += duty;
    let nextHeld = pwm >= 1;
    if (nextHeld) pwm -= 1;
    if (state.fire.phase === 'penalty') nextHeld = false;
    if (held && !nextHeld) releaseId++;
    held = nextHeld;
    const eventId = state.eventId, before = { x: state.x, z: state.z };
    stepGame(state, { aimX, aimZ, thrust: held, releaseId }, FIXED_STEP, course);
    if (state.eventId !== eventId && state.lastEvent === 'respawn') {
      failurePositions.push({ at: Number(state.elapsed.toFixed(2)), x: Number(before.x.toFixed(2)), z: Number(before.z.toFixed(2)), checkpoint: state.respawnZ });
      if (process.env.ROUTE_EVENTS === '1') console.log(JSON.stringify({ event: 'respawn', at: state.elapsed.toFixed(2), z: before.z.toFixed(2), checkpoint: state.respawnZ }));
      path = null; routeOrigin = null; pwm = 0;
      const retry = (retriesAtCheckpoint.get(state.respawnZ) ?? 0) + 1;
      retriesAtCheckpoint.set(state.respawnZ, retry);
      retryPause = 0.2 + 0.37 * (retry % 5);
      if (held) { held = false; releaseId++; }
    }
    if (state.crashTime !== null || state.fallTime !== null) { path = null; routeOrigin = null; }
    if (process.env.ROUTE_DEBUG === '1' && frame % 120 === 0) console.log(JSON.stringify({ t: state.elapsed.toFixed(1), x: state.x.toFixed(2), z: state.z.toFixed(2),
      vx: state.vx.toFixed(2), vz: state.vz.toFixed(2), targetX: targetX.toFixed(2), slope: slope.toFixed(2), plannerMisses,
      plan: (path ?? []).slice(0, 9).map(p => [p.z.toFixed(1), (p.x - course.center(p.z)).toFixed(1)]) }));
    peakSpeed = Math.max(peakSpeed, Math.hypot(state.vx, state.vz));
    if (state.lastEvent === 'checkpoint' && !flags.has(state.respawnZ)) {
      flags.add(state.respawnZ); checkpointTimes.push({ z: state.respawnZ, elapsed: Number(state.elapsed.toFixed(2)) });
    }
  }
  return { id: level.id, completed: state.phase === 'finished', elapsed: state.elapsed,
    z: state.z, finishZ: definition.finishZ, respawns: state.respawns, flags: [...flags], checkpointTimes,
    failurePositions, peakSpeed };
}

function runSimpleStrategy(course, strategy) {
  const state = createGame(course); startGame(state, course);
  let held = false, releaseId = 0, farthestZ = state.z;
  for (let frame = 0; frame < LIMIT_SECONDS / FIXED_STEP && state.phase === 'playing'; frame++) {
    let aimX = 0, aimZ = 1, thrust = false;
    if (strategy === 'follow-center') {
      const targetZ = Math.min(course.definition.finishZ - 2, state.z + 8), dx = course.center(targetZ) - state.x;
      const length = Math.hypot(dx, targetZ - state.z) || 1;
      aimX = dx / length; aimZ = (targetZ - state.z) / length;
    }
    if (strategy !== 'no-fire') {
      if (state.fire.phase === 'penalty' || (held && state.fire.heat >= 0.82)) { held = false; releaseId++; }
      else if (!held && !state.fire.releaseRequired && state.fire.heat <= 0.08) held = true;
      thrust = held;
    }
    stepGame(state, { aimX, aimZ, thrust, releaseId }, FIXED_STEP, course);
    farthestZ = Math.max(farthestZ, state.z);
  }
  return { strategy: strategy === 'always-forward' ? 'pulsed-forward' : strategy,
    completed: state.phase === 'finished', z: state.z, farthestZ, respawns: state.respawns };
}

const smoke = Boolean(process.env.ROUTE_SMOKE);
const checkpointFixture = smoke && Boolean(process.env.ROUTE_START_Z);
const results = smoke ? [runRoute(LEVELS[0])] : LEVELS.map(runRoute);
const simpleStrategies = smoke ? [] : ['no-fire', 'always-forward', 'follow-center'].map(strategy => runSimpleStrategy(LEVELS[0].course, strategy));
const report = { method: checkpointFixture ? 'Local checkpoint fixture; initial coordinates assigned for controller diagnosis' : 'Direct stepGame calls with fixed-step GameInput; no position writes or simulation teleports',
  budgetSecondsByMap: { desert: smoke ? DESERT_LIMIT_SECONDS : DESERT_ROUTE_BUDGET, jungle: LIMIT_SECONDS, winter: LIMIT_SECONDS },
  results, simpleStrategies };
await mkdir('artifacts/three-levels', { recursive: true });
await writeFile(`artifacts/three-levels/${checkpointFixture ? 'physics-route-fixture' : 'physics-route'}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!smoke) {
  assert.ok(results.every(result => result.completed), 'all physics routes finish without teleporting state');
  assert.ok(results.every(result => result.peakSpeed <= MAX_SPEED + 1e-8), 'MAX_SPEED remains enforced across maps');
  const canyon = results.find(result => result.id === 'desert');
  assert.deepEqual(canyon.flags, LEVELS[0].course.checkpoints);
  assert.ok(canyon.elapsed <= DESERT_ROUTE_BUDGET, 'the difficult desert route remains conservatively solvable under its 1800 second QA budget');
  assert.ok(simpleStrategies.every(result => !result.completed), 'simple desert strategies do not trivialize the course');
}
