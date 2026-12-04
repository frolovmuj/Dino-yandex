import type { CourseSection } from '../layout-types.ts';

type Episode = Readonly<{
  z: number; kind: 'slalom' | 'rotor' | 'pair' | 'drop';
  side?: -1 | 1; wind?: number; phase?: number;
}>;

// These helpers expand explicitly authored episodes, preserving their order and coordinates.
export function authorSection(id: string, intensity: CourseSection['intensity'], skill: string,
  episodes: readonly Episode[], difficulty: number): CourseSection {
  const rocks = [], gates = [], blowers = [], chasms = [], encounters = [];
  for (const [index, episode] of episodes.entries()) {
    const { z, kind, side = 1, wind, phase = 0 } = episode;
    const prefix = `e${index + 1}`;
    const hazardIds: string[] = [];
    const identify = (suffix: string) => { const id = `${prefix}-${suffix}`; hazardIds.push(id); return id; };
    if (kind === 'slalom') {
      for (let i = 0; i < 3; i++) rocks.push({ id: identify(`rock${i}`), z: z - 16 + i * 16,
        offsetX: (i % 2 ? -side : side) * (1.8 + difficulty * 0.25), radius: 1.8 + difficulty * 0.19 });
    }
    if (kind === 'rotor') gates.push({ id: identify('rotor'), z, offsetX: side * 1.2,
      halfLength: 4.9, radius: 0.44, angularSpeed: 0.48 + difficulty * 0.065, phase });
    if (kind === 'pair') {
      for (const bank of [-1, 1]) gates.push({ id: identify(`pair${bank}`), z,
        offsetX: bank * 5.6, halfLength: 3.4 + difficulty * 0.30, radius: 0.44,
        angularSpeed: 0.5 + difficulty * 0.10, reverse: bank === 1, phase: bank * phase });
    }
    if (kind === 'drop') chasms.push({ id: identify('drop'), startZ: z - 15, endZ: z + 15, side, reach: 0.9 + difficulty * 0.035 });
    if (wind) blowers.push({ id: identify('wind'), z, halfSpan: 10, acceleration: wind });
    encounters.push({ id: prefix, enterZ: z - 25, exitZ: z + 25, entryOffsetX: 0, hazardIds });
  }
  return { id, span: 240, intensity, skill, rocks, gates, blowers, chasms, encounters };
}
