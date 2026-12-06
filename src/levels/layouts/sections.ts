import type { CourseSection } from '../layout-types.ts';
import type { BlowerPulse } from '../types.ts';

type EpisodeKind = 'slalom' | 'rotor' | 'pair' | 'doublePair' | 'drop' | 'weave' | 'crossing' |
  'pocketMaze' | 'zigzagMaze' | 'finaleMaze' | 'gauntletMaze' | 'pendulum' | 'shuttle' |
  'pendulumScissors' | 'canyonSqueeze' | 'ice-press' | 'icicle-arch' | 'drift-ice' | 'sawmill';
type CrabOption = boolean | Readonly<{
  zOffset?: number; amplitudeX?: number; period?: number; phase?: number; count?: 1 | 2;
}>;
type Episode = Readonly<{
  z: number; kind: EpisodeKind;
  side?: -1 | 1; wind?: number; phase?: number; triple?: boolean;
  pulse?: BlowerPulse; currentSpeed?: number; crab?: CrabOption; pendulum?: boolean;
  pendulumAt?: 'entry' | 'exit'; shuttle?: boolean;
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
  const rocks: CourseSection['rocks'][number][] = [];
  const gates: CourseSection['gates'][number][] = [];
  const blowers: CourseSection['blowers'][number][] = [];
  const chasms: CourseSection['chasms'][number][] = [];
  const shuttles: NonNullable<CourseSection['shuttles']>[number][] = [];
  const pendulums: NonNullable<CourseSection['pendulums']>[number][] = [];
  const currentZones: NonNullable<CourseSection['currentZones']>[number][] = [];
  const winterHazards: NonNullable<CourseSection['winterHazards']>[number][] = [];
  const encounters: CourseSection['encounters'][number][] = [];
  for (const [index, episode] of episodes.entries()) {
    const { z, kind, side = 1, wind, phase = 0 } = episode;
    const prefix = `e${index + 1}`;
    const hazardIds: string[] = [];
    const identify = (suffix: string) => { const id = `${prefix}-${suffix}`; hazardIds.push(id); return id; };
    let encounterStart = z - 25, encounterEnd = z + 25;

    const addShuttle = (atZ: number, suffix: string, options: Partial<{
      amplitudeX: number; period: number; phase: number; offsetX: number;
    }> = {}) => shuttles.push({ id: identify(suffix), z: atZ, offsetX: options.offsetX ?? 0,
      radius: 1.2, amplitudeX: options.amplitudeX ?? 4.5, period: options.period ?? 3.4,
      phase: options.phase ?? phase });
    const addCrabs = () => {
      if (episode.crab === false || (!episode.crab && kind !== 'pendulum')) return;
      const options = typeof episode.crab === 'object' ? episode.crab : {};
      const defaultCount = kind === 'pocketMaze' || kind === 'zigzagMaze' ||
        kind === 'finaleMaze' || kind === 'gauntletMaze' ? 2 : 1;
      const count = options.count ?? defaultCount;
      for (let crabIndex = 0; crabIndex < count; crabIndex++) {
        const crabZ = z + (options.zOffset ?? (6 + crabIndex * 8));
        addShuttle(crabZ, `crab${crabIndex + 1}`, {
          amplitudeX: options.amplitudeX ?? 4.5, period: options.period ?? 3.4,
          phase: options.phase ?? (phase + crabIndex * Math.PI),
        });
      }
    };
    const addPendulum = (atZ: number, suffix: string, pendulumPhase = phase, offsetX = side * 0.8) =>
      pendulums.push({ id: identify(suffix), z: atZ, offsetX, halfLength: 3.85, radius: 0.55,
        amplitudeAngle: 1.1, period: Math.max(2.8, 4.4 - difficulty * 0.25), phase: pendulumPhase });
    const addPair = (atZ: number, suffix: string) => {
      for (const bank of [-1, 1]) gates.push({ id: identify(`${suffix}${bank}`), z: atZ,
        offsetX: bank * 5.6, halfLength: 3.4 + difficulty * 0.30, radius: 0.44,
        angularSpeed: 0.5 + difficulty * 0.10, reverse: bank === 1, phase: bank * phase });
    };

    if (kind === 'ice-press' || kind === 'icicle-arch' || kind === 'drift-ice' || kind === 'sawmill') {
      winterHazards.push({ id: identify(kind), kind, z, phase });
      encounterStart = z - 12; encounterEnd = z + 12;
    }
    if (kind === 'slalom') {
      for (let i = 0; i < 3; i++) rocks.push({ id: identify(`rock${i}`), z: z - 16 + i * 16,
        offsetX: (i % 2 ? -side : side) * (1.8 + difficulty * 0.25), radius: 1.8 + difficulty * 0.19 });
    }
    // Alternating rock screens block the centerline and one bank, leaving one
    // broad raft-center passage that switches sides from row to row.
    if (kind === 'weave' || kind === 'crossing') {
      for (let i = 0; i < 3; i++) {
        const rowZ = z - 18 + i * 18, blockedBank = (i % 2 ? -side : side);
        const label = kind === 'weave' ? 'weave' : 'cross';
        rocks.push({ id: identify(`${label}-center${i}`), z: rowZ, offsetX: side * 0.1, radius: 1.4 });
        rocks.push({ id: identify(`${label}-bank${i}`), z: rowZ, offsetX: -blockedBank * 4.8, radius: 1.5 });
        if (episode.triple) rocks.push({ id: identify(`${label}-middle${i}`), z: rowZ,
          offsetX: -blockedBank * 2.6, radius: 1.1 });
      }
      if (kind === 'crossing') {
        gates.push({ id: identify('cross-rotor'), z: z + 36, offsetX: side * 1.4,
          halfLength: 4.7, radius: 0.44, angularSpeed: 0.62 + difficulty * 0.06, phase, reverse: side < 0 });
        encounterEnd = z + 44;
      }
    }
    if (kind === 'pocketMaze' || kind === 'zigzagMaze' || kind === 'finaleMaze' || kind === 'gauntletMaze') {
      // gauntletMaze reuses the finale's six-row branch layout and IDs so all
      // authored finales are included in the named-maze route checks.
      const mazeName = kind === 'gauntletMaze' ? 'finaleMaze' : kind;
      const rows = MAZE_ROWS[mazeName];
      for (const [rowIndex, row] of rows.entries()) {
        const blockedBank = row.side * side;
        const centerSuffix = `${mazeName}-r${rowIndex + 1}`;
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
      if (kind === 'finaleMaze' || kind === 'gauntletMaze') {
        gates.push({ id: identify('maze-exit-rotor'), z: z + 40, offsetX: -side * 1.3,
          halfLength: 4.7, radius: 0.44, angularSpeed: 0.72 + difficulty * 0.045, phase, reverse: side > 0 });
      }
      encounterStart = z + rows[0].z - 12;
      encounterEnd = (kind === 'finaleMaze' || kind === 'gauntletMaze')
        ? z + 46 : z + rows.at(-1)!.z + 12;
    }
    if (kind === 'rotor') gates.push({ id: identify('rotor'), z, offsetX: side * 1.2,
      halfLength: 4.9, radius: 0.44, angularSpeed: 0.48 + difficulty * 0.065, phase });
    if (kind === 'pair') addPair(z, 'pair');
    if (kind === 'doublePair') {
      addPair(z - 8, 'pairA');
      addPair(z + 8, 'pairB');
    }
    if (kind === 'drop' || kind === 'canyonSqueeze') {
      chasms.push({ id: identify(kind === 'drop' ? 'drop' : 'squeeze'), startZ: z - 15, endZ: z + 15,
        side, reach: 0.9 + difficulty * 0.035 });
    }
    if (kind === 'pendulum') addPendulum(z, 'pendulum');
    if (kind === 'pendulumScissors') {
      addPendulum(z - 5, 'pendulumA', phase, -side * 0.8);
      addPendulum(z + 5, 'pendulumB', phase + Math.PI, side * 0.8);
      encounterStart = z - 14; encounterEnd = z + 14;
    }
    if (episode.pendulum && kind !== 'pendulum' && kind !== 'canyonSqueeze' && kind !== 'pendulumScissors') {
      let pendulumZ = z + (kind === 'drop' ? 10 : 0);
      if (kind === 'crossing') pendulumZ = z + (episode.pendulumAt === 'entry' ? -20 : 26);
      if (kind === 'pocketMaze' || kind === 'zigzagMaze' || kind === 'finaleMaze' || kind === 'gauntletMaze') {
        const mazeName = kind === 'gauntletMaze' ? 'finaleMaze' : kind;
        const rows = MAZE_ROWS[mazeName];
        pendulumZ = z + (episode.pendulumAt === 'entry' ? rows[0].z - 8 : rows.at(-1)!.z + 8);
      }
      addPendulum(pendulumZ, 'pendulum');
    }
    if (kind === 'shuttle' || episode.shuttle) {
      addShuttle(z, 'shuttle', { amplitudeX: 4.8, period: Math.max(2.6, 4.2 - difficulty * 0.25) });
    }
    addCrabs();
    if (wind) blowers.push({ id: identify('wind'), z, halfSpan: 10,
      acceleration: Math.sign(wind) * Math.min(6.15, Math.abs(wind) * 1.45), pulse: episode.pulse });
    if (episode.currentSpeed !== undefined) currentZones.push({ id: identify('current'),
      startZ: z - 22, endZ: z + 22, speed: episode.currentSpeed });
    encounters.push({ id: prefix, enterZ: encounterStart, exitZ: encounterEnd, entryOffsetX: 0, hazardIds });
  }
  return { id, span: 240, intensity, skill, rocks, gates, blowers, chasms, shuttles, pendulums, currentZones, ...(winterHazards.length ? { winterHazards } : {}), encounters };
}
