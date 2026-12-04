import type { CourseRuntime, RotatingGate } from '../levels/types.ts';
import { createFire, stepFire } from './fire.ts';
import type { FireState } from './fire.ts';

export const MAX_SPEED = 7.2;
export const FIXED_STEP = 1 / 120;
export type Phase = 'ready' | 'playing' | 'paused' | 'finished';
export type GameEvent = 'none' | 'bump' | 'checkpoint' | 'respawn' | 'finish';
export type GameInput = { aimX: number; aimZ: number; thrust: boolean; releaseId?: number };
export type GameState = {
  phase: Phase; x: number; z: number; vx: number; vz: number;
  aimX: number; aimZ: number; radius: number; elapsed: number;
  fallTime: number | null;
  checkpoint: boolean; respawnZ: number; respawns: number; eventId: number; lastEvent: GameEvent;
  fire: FireState;
  levelId: CourseRuntime['definition']['id'];
};

export function createGame(course: CourseRuntime): GameState {
  const { startZ, id } = course.definition;
  return { phase: 'ready', x: course.center(startZ), z: startZ, vx: 0, vz: 0,
    aimX: 0, aimZ: 1, radius: 1.15, elapsed: 0, fallTime: null, checkpoint: false,
    respawnZ: course.definition.checkpointZ, respawns: 0, eventId: 0, lastEvent: 'none', fire: createFire(), levelId: id };
}
export function startGame(s: GameState, course: CourseRuntime) { Object.assign(s, createGame(course), { phase: 'playing' }); }
export function pauseGame(s: GameState) { if (s.phase === 'playing') s.phase = 'paused'; }
export function resumeGame(s: GameState) { if (s.phase === 'paused') s.phase = 'playing'; }
function emit(s: GameState, event: GameEvent) { s.lastEvent = event; s.eventId++; }
function assertCourse(s: GameState, course: CourseRuntime) {
  if (s.levelId !== course.definition.id) throw new Error(`State level ${s.levelId} does not match course ${course.definition.id}`);
}
export function returnToCheckpoint(s: GameState, course: CourseRuntime) {
  assertCourse(s, course);
  s.z = s.checkpoint ? s.respawnZ : course.definition.startZ;
  s.x = course.center(s.z); s.vx = 0; s.vz = 0; s.aimX = 0; s.aimZ = 1;
  s.fallTime = null;
  s.respawns++; emit(s, 'respawn');
}

function circleBump(s: GameState, x: number, z: number, radius: number) {
  let dx = s.x - x, dz = s.z - z;
  let dist = Math.hypot(dx, dz);
  const limit = s.radius + radius;
  if (dist >= limit) return;
  if (dist < 0.00001) { dx = 1; dz = 0; dist = 1; }
  const nx = dx / dist, nz = dz / dist;
  s.x = x + nx * limit; s.z = z + nz * limit;
  const dot = s.vx * nx + s.vz * nz;
  if (dot < 0) { s.vx -= 1.45 * dot * nx; s.vz -= 1.45 * dot * nz; }
  if (dot < -0.5) emit(s, 'bump');
}
function hitsGate(s: GameState, gate: RotatingGate): boolean {
  if (Math.abs(s.z - gate.z) > gate.halfLength + gate.radius + s.radius) return false;
  const g = gate.segmentAt(s.elapsed);
  const dx = g.bx - g.ax, dz = g.bz - g.az;
  const t = Math.max(0, Math.min(1, ((s.x - g.ax) * dx + (s.z - g.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(s.x - (g.ax + t * dx), s.z - (g.az + t * dz)) < s.radius + gate.radius;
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
    if (s.fallTime !== null) {
      s.fallTime += h;
      if (s.fallTime >= 0.65) { returnToCheckpoint(s, course); break; }
      continue;
    }
    stepFire(s.fire, input.thrust, h, input.releaseId);
    if (s.fire.burning) { s.vx += s.aimX * 6.8 * h; s.vz += s.aimZ * 6.8 * h; }
    s.vx += course.windAt(s.z) * h;
    const drag = Math.exp(-0.52 * h);
    s.vx *= drag;
    const currentSpeed = course.definition.currentSpeed;
    s.vz = currentSpeed + (s.vz - currentSpeed) * drag;
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > MAX_SPEED) { s.vx *= MAX_SPEED / speed; s.vz *= MAX_SPEED / speed; }
    s.x += s.vx * h; s.z += s.vz * h;
    if (s.z < 0) { s.z = 0; s.vz = Math.abs(s.vz) * 0.3; }
    for (const rock of course.rocks) circleBump(s, rock.x, rock.z, rock.radius);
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
    if (course.gates.some(gate => hitsGate(s, gate))) { returnToCheckpoint(s, course); break; }
    if (s.z >= course.definition.finishZ) { s.phase = 'finished'; s.vx = 0; s.vz = 0; s.fire.burning = false; s.fire.intensity = 0; emit(s, 'finish'); break; }
  }
}
