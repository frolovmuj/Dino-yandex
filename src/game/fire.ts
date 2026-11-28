export const FIRE_SECONDS = 6;
export const COOLING_SECONDS = 6;
export const PENALTY_SECONDS = 1;
export type FireState = {
  phase: 'ready' | 'penalty' | 'cooldown';
  heat: number;
  penaltyRemaining: number;
  burning: boolean;
  intensity: number;
  ashId: number;
  releaseRequired: boolean;
  releaseId: number;
};

export function createFire(): FireState {
  return { phase: 'ready', heat: 0, penaltyRemaining: 0, burning: false, intensity: 0, ashId: 0, releaseRequired: false, releaseId: 0 };
}

export function stepFire(f: FireState, held: boolean, dt: number, releaseId?: number) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const seconds = Math.min(dt, 0.075);
  f.burning = false; f.intensity = 0;
  if (!held || (releaseId !== undefined && releaseId !== f.releaseId)) f.releaseRequired = false;
  if (releaseId !== undefined) f.releaseId = releaseId;
  if (f.phase === 'penalty') {
    f.penaltyRemaining = Math.max(0, f.penaltyRemaining - seconds);
    if (f.penaltyRemaining < 1e-8) {
      f.penaltyRemaining = 0; f.phase = 'cooldown'; f.ashId++;
    }
    return;
  }
  if (f.phase === 'cooldown') {
    f.releaseRequired = held;
    f.heat = Math.max(0, f.heat - seconds / COOLING_SECONDS);
    if (f.heat < 1e-8) { f.heat = 0; f.phase = 'ready'; }
    return;
  }
  if (held && !f.releaseRequired) {
    f.heat = Math.min(1, f.heat + seconds / FIRE_SECONDS);
    if (f.heat >= 1 - 1e-8) {
      f.heat = 1; f.phase = 'penalty'; f.penaltyRemaining = PENALTY_SECONDS; f.releaseRequired = true;
    } else {
      f.burning = true; f.intensity = 1 - 0.85 * f.heat;
    }
  } else {
    f.heat = Math.max(0, f.heat - seconds / COOLING_SECONDS);
  }
}
