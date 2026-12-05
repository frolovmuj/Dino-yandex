import { FIXED_STEP, stepGame } from '../../src/game/simulation.ts';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/**
 * Find the nearest paired-gate row ahead of the raft.
 * @param {import('../../src/levels/types.ts').CourseRuntime} course
 * @param {import('../../src/game/simulation.ts').GameState} state
 * @returns {{ gateZ: number, gates: object[] } | null}
 */
export function findPairedGateAhead(course, state) {
  const rows = new Map();
  for (const gate of course.gates) {
    const row = rows.get(gate.z) ?? [];
    row.push(gate);
    rows.set(gate.z, row);
  }
  const candidate = [...rows.entries()]
    .filter(([gateZ, gates]) => gates.length >= 2 && gateZ - state.z <= 18 && state.z < gateZ - 7)
    .sort(([a], [b]) => a - b)[0];
  return candidate ? { gateZ: candidate[0], gates: candidate[1] } : null;
}

function makeInput(course, state, targetX, desiredVZ, control) {
  const dx = targetX - state.x;
  const desiredVX = clamp(dx * 1.5, -4.8, 4.8);
  const correctionX = 3.5 * (desiredVX - state.vx) + 0.52 * state.vx - course.windAt(state.z);
  const correctionZ = 3.5 * (desiredVZ - state.vz) + 0.52 * (state.vz - course.definition.currentSpeed);
  const correctionLength = Math.hypot(correctionX, correctionZ);
  const aimLength = Math.hypot(dx, 4) || 1;
  const directionX = dx / aimLength, directionZ = 4 / aimLength;
  const aimX = correctionLength > 0.25 ? correctionX / correctionLength : directionX;
  const aimZ = correctionLength > 0.25 ? correctionZ / correctionLength : directionZ;
  const duty = correctionLength > 0.25 ? clamp(correctionLength / 6.8, 0, 0.98) : 0;
  control.pwm += duty;
  let nextHeld = control.pwm >= 1;
  if (nextHeld) control.pwm -= 1;
  if (state.fire.phase === 'penalty') nextHeld = false;
  if (control.held && !nextHeld) control.releaseId++;
  control.held = nextHeld;
  return { aimX, aimZ, thrust: control.held, releaseId: control.releaseId };
}

/**
 * Roll out paired-gate wait and crossing candidates against the real simulation.
 * The returned trace can be replayed by consecutive stepGame calls unchanged.
 * @param {import('../../src/levels/types.ts').CourseRuntime} course
 * @param {import('../../src/game/simulation.ts').GameState} state
 * @param {{ releaseId?: number, held?: boolean, pwm?: number }} [initialControl]
 * @returns {{ trace: object[], control: { held: boolean, releaseId: number, pwm: number }, exitZ: number, waitSeconds: number, speed: number } | null}
 */
export function planPairedGateCrossing(course, state, { releaseId = 0, held = false, pwm = 0 } = {}) {
  const pair = findPairedGateAhead(course, state);
  if (!pair) return null;
  const targetX = pair.gates.reduce((sum, gate) => sum + gate.x, 0) / pair.gates.length;
  const startElapsed = state.elapsed;
  const baseRespawns = state.respawns;

  for (let waitSeconds = 0; waitSeconds <= 12 + 1e-8; waitSeconds += 0.25) {
    for (const speed of [3.5, 5.5]) {
      const trial = structuredClone(state);
      const control = { held, releaseId, pwm };
      const trace = [];
      const deadline = startElapsed + waitSeconds + 16;
      let failed = false;
      while (trial.elapsed < deadline && trial.phase === 'playing') {
        const waiting = trial.elapsed - startElapsed < waitSeconds - 1e-8;
        let desiredVZ;
        if (waiting) {
          const targetZ = pair.gateZ - 10;
          desiredVZ = clamp((targetZ - trial.z) * 1.5, -2.5, 2.5);
        } else {
          desiredVZ = speed;
        }
        const input = makeInput(course, trial, targetX, desiredVZ, control);
        trace.push(input);
        stepGame(trial, input, FIXED_STEP, course);
        if (trial.respawns !== baseRespawns || trial.crashTime !== null || trial.fallTime !== null) {
          failed = true;
          break;
        }
        if (trial.z > pair.gateZ + 8) {
          return {
            trace,
            control: { held: control.held, releaseId: control.releaseId, pwm: control.pwm },
            exitZ: trial.z,
            waitSeconds,
            speed,
          };
        }
      }
      if (failed) continue;
    }
  }
  return null;
}
