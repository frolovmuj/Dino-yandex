/** Ignore small finger movements around the centre of the mobile stick. */
export function joystickDeadZone(width: number): number {
  return Math.max(12, width * 0.11);
}

/** Smooth along the shortest arc, with a turn-speed cap (radians per second). */
export function smoothJoystickAngle(current: number, target: number, dt: number): number {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const seconds = Number.isFinite(dt) ? Math.min(0.075, Math.max(0, dt)) : 0;
  const step = delta * (1 - Math.exp(-7 * seconds));
  const limit = 5 * seconds;
  return current + Math.max(-limit, Math.min(limit, step));
}
