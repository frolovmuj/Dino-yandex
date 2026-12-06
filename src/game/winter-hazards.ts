import type { WinterHazardDefinition } from '../levels/types.ts';
export type Point = readonly [number, number];
export const PRESS_OUTLINE: readonly Point[] = [[-1.6,-1.7],[0.8,-1.9],[1.9,-1.1],[1.7,1.5],[-1.4,1.8]];
export const WINTER_FRAME_SCALE = 1.6;
export const ICICLE_LANES = [-2.7, -0.9, 0.9, 2.7] as const;
export const pressOpening = (t: number) => 2.1 + (1 + Math.cos(t * Math.PI / 3)) * 1.05;
export const SAWMILL_Y = 3.55;
export const SAWMILL_SPEED = 0.4;
export const sawAngle = (t: number) => t * SAWMILL_SPEED;
export function iciclePose(time: number, lane: number) {
  const t = ((time + lane * 1.2) % 6 + 6) % 6;
  return { t, visible: t < 3.35, warning: t >= 1.5 && t < 3.35,
    y: 4.5 - (t > 2.5 ? 5 * (t - 2.5) ** 2 : 0),
    shake: t > 1.5 && t < 2.5 ? Math.sin(t * 70) * 0.045 : 0 };
}
export function iceOutline(variant: number): readonly Point[] {
  return Array.from({ length: 7 }, (_, i) => {
    const a = i * Math.PI * 2 / 7, r = 1.8 + 0.3 * Math.sin(i * 4.1 + variant * 2.3);
    return [Math.cos(a) * r * 1.3, Math.sin(a) * r] as const;
  });
}
export function driftPose(time: number, variant: number) {
  return { x: Math.sin(time * 0.35 + variant) * 2.8,
    y: Math.sin(time * 1.3 + variant) * 0.055,
    z: Math.cos(time * 0.3 + variant) * 0.8,
    angle: time * 0.09 + variant };
}
export type WinterCollider = { polygon: readonly Point[] } | { x: number; z: number; radius: number };
const rectangle = (x: number, z: number, hx: number, hz: number): WinterCollider =>
  ({ polygon: [[x-hx,z-hz],[x+hx,z-hz],[x+hx,z+hz],[x-hx,z+hz]] });
function transformed(points: readonly Point[], x: number, z: number, angle: number, scale = 1): WinterCollider {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { polygon: points.map(([px,pz]) => [x + scale * (px*c + pz*s), z + scale * (-px*s + pz*c)]) };
}
/** Local XZ colliders of visible bodies only; overhead decorations are never lethal. */
export function winterColliders(kind: WinterHazardDefinition['kind'], time: number): WinterCollider[] {
  const result: WinterCollider[] = [];
  if (kind === 'ice-press') for (const side of [-1, 1]) {
    const x = side * pressOpening(time), angle = side < 0 ? Math.PI : 0;
    result.push(transformed(PRESS_OUTLINE, x, 0, angle));
    for (let i = 0; i < 3; i++) {
      const z = -1.15 + i * 1.1;
      result.push(transformed([[-1,z-0.5],[-2.4,z],[-1,z+0.5]], x, 0, angle));
    }
  }
  if (kind === 'sawmill') {
    for (const side of [-1, 1]) for (const z of [-1.4, 1.4])
      result.push(rectangle(side * 4.1 * WINTER_FRAME_SCALE, z, 0.675 * WINTER_FRAME_SCALE, 0.575));
    for (let i = 0; i < 4; i++) {
      const a = sawAngle(time) + i * Math.PI / 2;
      // Clip the rotating paddle's YZ rectangle to the raft's physical height.
      let polygon: Point[] = [[1.71,-0.15],[2.67,-0.15],[2.67,0.15],[1.71,0.15]]
        .map(([y,z]) => [SAWMILL_Y + y*Math.cos(a)-z*Math.sin(a), y*Math.sin(a)+z*Math.cos(a)]);
      for (const [height, sign] of [[0, 1], [1.05, -1]]) {
        const clipped: Point[] = [];
        for (let j = 0; j < polygon.length; j++) {
          const p = polygon[j], q = polygon[(j+1)%polygon.length];
          const inside = sign*(p[0]-height) >= 0, nextInside = sign*(q[0]-height) >= 0;
          if (inside) clipped.push(p);
          if (inside !== nextInside) { const t = (height-p[0])/(q[0]-p[0]); clipped.push([height,p[1]+t*(q[1]-p[1])]); }
        }
        polygon = clipped;
      }
      if (polygon.length) {
        const zs = polygon.map(p => p[1]), min = Math.min(...zs), max = Math.max(...zs);
        result.push(rectangle(0, (min+max)/2, 3.45 * WINTER_FRAME_SCALE, (max-min)/2));
      }
    }
  }
  if (kind === 'icicle-arch') {
    for (const side of [-1, 1]) result.push(rectangle(side*4.1*WINTER_FRAME_SCALE, 0, WINTER_FRAME_SCALE, 1.1));
    ICICLE_LANES.forEach((x, i) => {
      const pose = iciclePose(time, i);
      if (pose.visible && pose.y - 1.8 < 1.05) {
        // Taper the footprint as the tip enters raft height, instead of killing the whole warning disc.
        const width = Math.max(0, Math.min(1, (1.05 - pose.y + 1.8) / 1.8));
        result.push({ x: (x + pose.shake)*WINTER_FRAME_SCALE, z: 0, radius: (0.38+i*0.025)*width*WINTER_FRAME_SCALE });
      }
    });
  }
  if (kind === 'drift-ice') for (let i = 0; i < 2; i++) {
    const pose = driftPose(time, i);
    result.push(transformed(iceOutline(i), pose.x, pose.z + (i ? 4 : -4), pose.angle));
  }
  return result;
}
export function touchesWinterCollider(x: number, z: number, radius: number, collider: WinterCollider): boolean {
  if (!('polygon' in collider)) return Math.hypot(x-collider.x,z-collider.z) < radius+collider.radius;
  let inside = false;
  const p = collider.polygon;
  for (let i = 0, j = p.length-1; i < p.length; j = i++) {
    const [ax,az] = p[j], [bx,bz] = p[i];
    if ((az > z) !== (bz > z) && x < (bx-ax)*(z-az)/(bz-az)+ax) inside = !inside;
    const dx = bx-ax, dz = bz-az, length = dx*dx+dz*dz;
    const t = length ? Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length)) : 0;
    if (Math.hypot(x-ax-t*dx,z-az-t*dz) < radius) return true;
  }
  return inside;
}
export function hitsWinterHazard(hazard: WinterHazardDefinition, centerX: number, x: number, z: number, radius: number, elapsed: number) {
  if (Math.abs(z-hazard.z) > 9 + radius) return false;
  return winterColliders(hazard.kind, elapsed + (hazard.phase ?? 0))
    .some(c => touchesWinterCollider(x-centerX,z-hazard.z,radius,c));
}
