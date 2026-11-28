import { START_Z, FINISH_Z, CHECKPOINT_Z, ROCKS, channelCenter, channelHalfWidth, gateSegment, GATE_RADIUS } from './course.ts';
import { createFire, stepFire } from './fire.ts';
import type { FireState } from './fire.ts';

export const MAX_SPEED = 7.2;
export const CURRENT_SPEED = 0.65;
export const FIXED_STEP = 1 / 120;
export type Phase = 'ready' | 'playing' | 'paused' | 'finished';
export type GameEvent = 'none' | 'bump' | 'checkpoint' | 'respawn' | 'finish';
export type GameInput = { aimX: number; aimZ: number; thrust: boolean; releaseId?: number };
export type GameState = {
  phase: Phase; x: number; z: number; vx: number; vz: number;
  aimX: number; aimZ: number; radius: number; elapsed: number;
  checkpoint: boolean; respawns: number; eventId: number; lastEvent: GameEvent;
  fire: FireState;
};

export function createGame(): GameState {
  return { phase: 'ready', x: channelCenter(START_Z), z: START_Z, vx: 0, vz: 0,
    aimX: 0, aimZ: 1, radius: 1.15, elapsed: 0, checkpoint: false,
    respawns: 0, eventId: 0, lastEvent: 'none', fire: createFire() };
}
export function startGame(s: GameState) { Object.assign(s, createGame(), { phase: 'playing' }); }
export function pauseGame(s: GameState) { if (s.phase === 'playing') s.phase = 'paused'; }
export function resumeGame(s: GameState) { if (s.phase === 'paused') s.phase = 'playing'; }
function emit(s: GameState, event: GameEvent) { s.lastEvent = event; s.eventId++; }
export function returnToCheckpoint(s: GameState) {
  s.z = s.checkpoint ? CHECKPOINT_Z : START_Z;
  s.x = channelCenter(s.z); s.vx = 0; s.vz = 0; s.aimX = 0; s.aimZ = 1;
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
function hitsGate(s: GameState): boolean {
  const g = gateSegment(s.elapsed);
  const dx = g.bx - g.ax, dz = g.bz - g.az;
  const t = Math.max(0, Math.min(1, ((s.x - g.ax) * dx + (s.z - g.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(s.x - (g.ax + t * dx), s.z - (g.az + t * dz)) < s.radius + GATE_RADIUS;
}

export function stepGame(s: GameState, input: GameInput, dt: number) {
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
    stepFire(s.fire, input.thrust, h, input.releaseId);
    if (s.fire.burning) { s.vx += s.aimX * 6.8 * h; s.vz += s.aimZ * 6.8 * h; }
    const drag = Math.exp(-0.52 * h);
    s.vx *= drag;
    s.vz = CURRENT_SPEED + (s.vz - CURRENT_SPEED) * drag;
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > MAX_SPEED) { s.vx *= MAX_SPEED / speed; s.vz *= MAX_SPEED / speed; }
    s.x += s.vx * h; s.z += s.vz * h;
    if (s.z < 0) { s.z = 0; s.vz = Math.abs(s.vz) * 0.3; }
    for (const rock of ROCKS) circleBump(s, rock.x, rock.z, rock.radius);
    const center = channelCenter(s.z), width = channelHalfWidth(s.z) - s.radius;
    if (s.x < center - width || s.x > center + width) {
      const side = s.x > center ? 1 : -1;
      s.x = center + side * width;
      if (s.vx * side > 0) { if (Math.abs(s.vx) > 0.6) emit(s, 'bump'); s.vx *= -0.35; }
      s.vz *= 0.985;
    }
    if (!s.checkpoint && s.z >= CHECKPOINT_Z) { s.checkpoint = true; emit(s, 'checkpoint'); }
    if (hitsGate(s)) { returnToCheckpoint(s); break; }
    if (s.z >= FINISH_Z) { s.phase = 'finished'; s.vx = 0; s.vz = 0; s.fire.burning = false; s.fire.intensity = 0; emit(s, 'finish'); break; }
  }
}
