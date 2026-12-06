/** Canonical winter hanging-log geometry, shared by simulation and scene. */
export const HANGING_LOG = Object.freeze({
  centerBelowHook: 1.03,
  halfLengthX: 0.9,
  radius: 0.525,
});

export type HangingLogGeometry = Readonly<{ centerX: number; centerZ: number; halfWidthX: number; radius: number }>;

/** Project the visible log body into the course's XZ collision plane. */
export function hangingLogGeometry(x: number, z: number, halfLength: number, angleAt: number): HangingLogGeometry {
  return {
    centerX: x - (halfLength + HANGING_LOG.centerBelowHook) * Math.sin(angleAt),
    centerZ: z,
    halfWidthX: HANGING_LOG.halfLengthX * Math.abs(Math.cos(angleAt)),
    radius: HANGING_LOG.radius,
  };
}
