export const START_Z = 4;
export const CHECKPOINT_Z = 105;
export const FINISH_Z = 218;
export const COURSE_LENGTH = 230;
export const GATE_Z = 162;
export const GATE_HALF_LENGTH = 5.3;
export const GATE_RADIUS = 0.44;
export const GATE_SPEED = 0.55;

export function channelCenter(z: number): number {
  return 3.7 * Math.sin((z - START_Z) / 24) + 1.7 * Math.sin((z - START_Z) / 11);
}
export function channelHalfWidth(z: number): number {
  return 8.8 + 1.1 * Math.sin(z / 17);
}
export type Rock = { x: number; z: number; radius: number };
export const ROCKS: Rock[] = [
  { x: channelCenter(37) - 3.6, z: 37, radius: 1.65 },
  { x: channelCenter(47) + 3.2, z: 47, radius: 1.9 },
  { x: channelCenter(68) - 1, z: 68, radius: 2.1 },
  { x: channelCenter(82) + 4.5, z: 82, radius: 1.5 },
  { x: channelCenter(126) - 3.4, z: 126, radius: 1.8 },
  { x: channelCenter(137) + 3.6, z: 137, radius: 1.65 },
  { x: channelCenter(191) - 1.5, z: 191, radius: 2.1 },
  { x: channelCenter(202) + 4.2, z: 202, radius: 1.2 },
];

export function gateSegment(time: number) {
  const angle = time * GATE_SPEED;
  const dx = Math.cos(angle) * GATE_HALF_LENGTH;
  const dz = Math.sin(angle) * GATE_HALF_LENGTH;
  const cx = channelCenter(GATE_Z);
  return { ax: cx - dx, az: GATE_Z - dz, bx: cx + dx, bz: GATE_Z + dz };
}
