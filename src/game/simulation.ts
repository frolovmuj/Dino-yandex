import { hitsWinterHazard } from './winter-hazards.ts';
import type { CourseRuntime, PendulumHazard, RotatingGate } from '../levels/types.ts';
import { createFire, stepFire } from './fire.ts';
import type { FireState } from './fire.ts';
import type { WinterHazardDefinition } from '../levels/types.ts';

export const MAX_SPEED = 7.2;
export const ROCK_CRASH_DURATION = 2;
export const FIXED_STEP = 1 / 120;
export type Phase = 'ready' | 'playing' | 'paused' | 'finished';
export type GameEvent = 'none' | 'bump' | 'rock-hit' | 'checkpoint' | 'respawn' | 'finish';
export type RespawnCause = 'manual' | 'fall' | 'rock' | 'gate' | 'pendulum' | 'hanging-log' | 'crab' | WinterHazardDefinition['kind'];
export type GameInput = { aimX: number; aimZ: number; thrust: boolean; releaseId?: number };
export type GameState = {
  phase: Phase; x: number; z: number; vx: number; vz: number;
  aimX: number; aimZ: number; radius: number; elapsed: number;
  fallTime: number | null; crashTime: number | null;
  checkpoint: boolean; respawnZ: number; respawns: number; eventId: number; lastEvent: GameEvent;
  lastRespawnCause: RespawnCause | null;
  fire: FireState;
  levelId: CourseRuntime['definition']['id'];
};

export function createGame(course: CourseRuntime): GameState {
  const { startZ, id } = course.definition;
  return { phase: 'ready', x: course.center(startZ), z: startZ, vx: 0, vz: 0,
    aimX: 0, aimZ: 1, radius: 1.15, elapsed: 0, fallTime: null, crashTime: null, checkpoint: false,
    respawnZ: course.definition.checkpointZ, respawns: 0, eventId: 0, lastEvent: 'none', lastRespawnCause: null, fire: createFire(), levelId: id };
}
export function startGame(s: GameState, course: CourseRuntime) { Object.assign(s, createGame(course), { phase: 'playing' }); }
export function pauseGame(s: GameState) { if (s.phase === 'playing') s.phase = 'paused'; }
export function resumeGame(s: GameState) { if (s.phase === 'paused') s.phase = 'playing'; }
function emit(s: GameState, event: GameEvent) { s.lastEvent = event; s.eventId++; }
function assertCourse(s: GameState, course: CourseRuntime) {
  if (s.levelId !== course.definition.id) throw new Error(`State level ${s.levelId} does not match course ${course.definition.id}`);
}
export function returnToCheckpoint(s: GameState, course: CourseRuntime, cause: RespawnCause = 'manual') {
  assertCourse(s, course);
  s.z = s.checkpoint ? s.respawnZ : course.definition.startZ;
  s.x = course.center(s.z); s.vx = 0; s.vz = 0; s.aimX = 0; s.aimZ = 1;
  s.fallTime = null;
  s.crashTime = null;
  s.fire.burning = false; s.fire.intensity = 0;
  s.respawns++; s.lastRespawnCause = cause; emit(s, 'respawn');
}

function hitsSegment(s: GameState, hazard: Pick<RotatingGate | PendulumHazard,
  'z' | 'halfLength' | 'radius' | 'segmentAt'>): boolean {
  if (Math.abs(s.z - hazard.z) > hazard.halfLength + hazard.radius + s.radius) return false;
  const g = hazard.segmentAt(s.elapsed);
  const dx = g.bx - g.ax, dz = g.bz - g.az;
  const t = Math.max(0, Math.min(1, ((s.x - g.ax) * dx + (s.z - g.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(s.x - (g.ax + t * dx), s.z - (g.az + t * dz)) < s.radius + hazard.radius;
}

export function stepGame(s: GameState, input: GameInput, dt: number, course: CourseRuntime) {
  assertCourse(s, course);
  if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
  const seconds = Math.min(dt, 0.075);
  const steps = Math.max(1, Math.ceil(seconds / FIXED_STEP));
  const h = seconds / steps;
  const aimLength = Math.hypot(input.aimX, input.aimZ);
  if (Number.isFinite(aimLength) && aimLength > 0.01) {
    s.aimX = input.aimX / aimLength; s.aimZ = input.aimZ / aimLength;
  }
  for (let i = 0; i < steps; i++) {
    s.elapsed += h;
    if (s.crashTime !== null) {
      s.crashTime += h;
      if (s.crashTime >= ROCK_CRASH_DURATION) { returnToCheckpoint(s, course, 'rock'); break; }
      continue;
    }
    if (s.fallTime !== null) {
      s.fallTime += h;
      if (s.fallTime >= 0.65) { returnToCheckpoint(s, course, 'fall'); break; }
      continue;
    }
    stepFire(s.fire, input.thrust, h, input.releaseId);
    if (s.fire.burning) { s.vx += s.aimX * 6.8 * h; s.vz += s.aimZ * 6.8 * h; }
    s.vx += course.windAt(s.z, s.elapsed) * h;
    const drag = Math.exp(-0.52 * h);
    s.vx *= drag;
    const currentSpeed = course.currentAt(s.z);
    s.vz = currentSpeed + (s.vz - currentSpeed) * drag;
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > MAX_SPEED) { s.vx *= MAX_SPEED / speed; s.vz *= MAX_SPEED / speed; }
    s.x += s.vx * h; s.z += s.vz * h;
    if (s.z < 0) { s.z = 0; s.vz = Math.abs(s.vz) * 0.3; }
    let hitRock = false;
    for (const rock of course.rocks) {
      const dz = s.z - rock.z, reach = s.radius + rock.radius;
      if (Math.abs(dz) < reach && Math.hypot(s.x - rock.x, dz) < reach) { hitRock = true; break; }
    }
    if (hitRock) {
      s.crashTime = 0; s.vx = 0; s.vz = 0;
      s.fire.burning = false; s.fire.intensity = 0;
      emit(s, 'rock-hit');
      continue;
    }
    const center = course.center(s.z), width = course.halfWidth(s.z) - s.radius;
    if (s.x < center - width || s.x > center + width) {
      const side = s.x > center ? 1 : -1;
      s.x = center + side * width;
      if (s.vx * side > 0) { if (Math.abs(s.vx) > 0.6) emit(s, 'bump'); s.vx *= -0.35; }
      s.vz *= 0.985;
    }
    // Let the rim overhang. The raft tips only when its center loses support.
    if (s.x < course.waterEdge(-1, s.z) || s.x > course.waterEdge(1, s.z)) {
      s.fallTime = 0;
      s.vx = 0; s.vz = 0; s.fire.burning = false; s.fire.intensity = 0;
      continue;
    }
    for (const z of course.checkpoints) {
      if (s.z < z) break;
      if (!s.checkpoint || z > s.respawnZ) {
        s.checkpoint = true; s.respawnZ = z; emit(s, 'checkpoint');
      }
    }
    const winterHit = (course.definition.winterHazards ?? []).find(hazard =>
      hitsWinterHazard(hazard, course.center(hazard.z), s.x, s.z, s.radius, s.elapsed));
    const gateHit = !winterHit && course.gates.some(gate => hitsSegment(s, gate));
    const pendulumHit = !winterHit && !gateHit && course.pendulums.find(pendulum => hitsSegment(s, pendulum));
    const crabHit = !winterHit && !gateHit && !pendulumHit && course.shuttles.some(shuttle => {
      const dz = s.z - shuttle.z, reach = s.radius + shuttle.radius;
      return Math.abs(dz) < reach && Math.hypot(s.x - shuttle.xAt(s.elapsed), dz) < reach;
    });
    if (winterHit || gateHit || pendulumHit || crabHit) {
      const cause: RespawnCause = winterHit?.kind ?? (gateHit ? 'gate' : pendulumHit ? (pendulumHit.motion === 'hanging-log' ? 'hanging-log' : 'pendulum') : 'crab');
      returnToCheckpoint(s, course, cause); break;
    }
    if (s.z >= course.definition.finishZ) { s.phase = 'finished'; s.vx = 0; s.vz = 0; s.fire.burning = false; s.fire.intensity = 0; emit(s, 'finish'); break; }
  }
}
