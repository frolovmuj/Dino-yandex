import type { CourseSection } from '../layout-types.ts';

type Episode = Readonly<{
  z: number; kind: 'slalom' | 'rotor' | 'pair' | 'drop' | 'weave' | 'crossing' | 'pocketMaze' | 'zigzagMaze' | 'finaleMaze';
  side?: -1 | 1; wind?: number; phase?: number; triple?: boolean;
}>;

const MAZE_ROWS = {
  pocketMaze: [
    { z: -18, side: 1, count: 3 }, { z: -8, side: 1, count: 3 },
    { z: 2, side: -1, count: 3 }, { z: 12, side: -1, count: 3 }, { z: 22, side: 1, count: 3 },
  ],
  zigzagMaze: [
    { z: -18, side: 1, count: 3 }, { z: -6, side: -1, count: 2 },
    { z: 6, side: 1, count: 3 }, { z: 18, side: -1, count: 3 },
  ],
  finaleMaze: [
    { z: -30, side: 1, count: 3 }, { z: -20, side: -1, count: 3 },
    { z: -10, side: 1, count: 3 }, { z: 0, side: -1, count: 3 },
    { z: 10, side: 1, count: 3 }, { z: 20, side: -1, count: 3 },
  ],
} as const;

// These helpers expand explicitly authored episodes, preserving their order and coordinates.
export function authorSection(id: string, intensity: CourseSection['intensity'], skill: string,
  episodes: readonly Episode[], difficulty: number): CourseSection {
  const rocks = [], gates = [], blowers = [], chasms = [], encounters = [];
  for (const [index, episode] of episodes.entries()) {
    const { z, kind, side = 1, wind, phase = 0 } = episode;
    const prefix = `e${index + 1}`;
    const hazardIds: string[] = [];
    const identify = (suffix: string) => { const id = `${prefix}-${suffix}`; hazardIds.push(id); return id; };
    let encounterStart = z - 25, encounterEnd = z + 25;
    if (kind === 'slalom') {
      for (let i = 0; i < 3; i++) rocks.push({ id: identify(`rock${i}`), z: z - 16 + i * 16,
        offsetX: (i % 2 ? -side : side) * (1.8 + difficulty * 0.25), radius: 1.8 + difficulty * 0.19 });
    }
    // Alternating rock screens block the centerline and one bank, leaving one
    // broad raft-center passage that switches sides from row to row.
    if (kind === 'weave') {
      for (let i = 0; i < 3; i++) {
        const rowZ = z - 18 + i * 18, blockedBank = (i % 2 ? -side : side);
        rocks.push({ id: identify(`weave-center${i}`), z: rowZ,
          offsetX: side * 0.1, radius: 1.4 });
        rocks.push({ id: identify(`weave-bank${i}`), z: rowZ,
          offsetX: -blockedBank * 4.8, radius: 1.5 });
        if (episode.triple) rocks.push({ id: identify(`weave-middle${i}`), z: rowZ,
          offsetX: -blockedBank * 2.6, radius: 1.1 });
      }
    }
    // Three alternating rock screens lead into a separate timed rotor.
    if (kind === 'crossing') {
      for (let i = 0; i < 3; i++) {
        const rowZ = z - 18 + i * 18, blockedBank = (i % 2 ? -side : side);
        rocks.push({ id: identify(`cross-center${i}`), z: rowZ,
          offsetX: side * 0.1, radius: 1.4 });
        rocks.push({ id: identify(`cross-bank${i}`), z: rowZ,
          offsetX: -blockedBank * 4.8, radius: 1.5 });
        if (episode.triple) rocks.push({ id: identify(`cross-middle${i}`), z: rowZ,
          offsetX: -blockedBank * 2.6, radius: 1.1 });
      }
      gates.push({ id: identify('cross-rotor'), z: z + 36, offsetX: side * 1.4,
        halfLength: 4.7, radius: 0.44, angularSpeed: 0.62 + difficulty * 0.06, phase, reverse: side < 0 });
    }
    if (kind === 'pocketMaze' || kind === 'zigzagMaze' || kind === 'finaleMaze') {
      const rows = MAZE_ROWS[kind];
      for (const [rowIndex, row] of rows.entries()) {
        const blockedBank = row.side * side;
        const centerSuffix = `${kind}-r${rowIndex + 1}`;
        rocks.push({ id: identify(`${centerSuffix}-center`), z: z + row.z,
          offsetX: side * 0.1, radius: 1.4 });
        rocks.push({ id: identify(`${centerSuffix}-inner`), z: z + row.z,
          offsetX: -blockedBank * 2.8, radius: 1.35 });
        if (row.count === 3) rocks.push({ id: identify(`${centerSuffix}-outer`), z: z + row.z,
          offsetX: -blockedBank * 5.8, radius: 1.5 });
      }
      if (kind === 'pocketMaze') {
        // A short rock chain makes a bank-side pocket beside the linked chicane.
        for (let i = 0; i < 5; i++) rocks.push({ id: identify(`pocket-edge${i}`), z: z - 12 + i * 3.5,
          offsetX: side * 6.8, radius: 0.7 });
      }
      if (kind === 'finaleMaze') gates.push({ id: identify('maze-exit-rotor'), z: z + 40, offsetX: -side * 1.3,
        halfLength: 4.7, radius: 0.44, angularSpeed: 0.72 + difficulty * 0.045, phase, reverse: side > 0 });
      encounterStart = z + rows[0].z - 12;
      encounterEnd = kind === 'finaleMaze' ? z + 46 : z + rows.at(-1)!.z + 12;
    }
    if (kind === 'rotor') gates.push({ id: identify('rotor'), z, offsetX: side * 1.2,
      halfLength: 4.9, radius: 0.44, angularSpeed: 0.48 + difficulty * 0.065, phase });
    if (kind === 'pair') {
      for (const bank of [-1, 1]) gates.push({ id: identify(`pair${bank}`), z,
        offsetX: bank * 5.6, halfLength: 3.4 + difficulty * 0.30, radius: 0.44,
        angularSpeed: 0.5 + difficulty * 0.10, reverse: bank === 1, phase: bank * phase });
    }
    if (kind === 'drop') chasms.push({ id: identify('drop'), startZ: z - 15, endZ: z + 15, side, reach: 0.9 + difficulty * 0.035 });
    if (wind) blowers.push({ id: identify('wind'), z, halfSpan: 10,
      acceleration: Math.sign(wind) * Math.min(6.15, Math.abs(wind) * 1.45) });
    if (kind === 'crossing') encounterEnd = z + 44;
    encounters.push({ id: prefix, enterZ: encounterStart, exitZ: encounterEnd, entryOffsetX: 0, hazardIds });
  }
  return { id, span: 240, intensity, skill, rocks, gates, blowers, chasms, encounters };
}
