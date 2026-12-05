import { authorSection as section } from './sections.ts';

export const DESERT_LAYOUT = [
  section('D1', 2, 'triple rock screens, crosswind and first drop', [{ z: 42, kind: 'weave', triple: true }, { z: 104, kind: 'crossing', wind: -2.2, phase: 0.4 }, { z: 180, kind: 'drop', side: -1, wind: -1.8 }], 1.2),
  section('D2', 2, 'bank changes through triple screens into a timed rotor', [{ z: 44, kind: 'weave', side: -1 }, { z: 112, kind: 'crossing', side: -1, wind: 2.4, phase: 0.7, triple: true }, { z: 185, kind: 'rotor', side: -1 }], 1.6),
  section('D3', 3, 'offset pocket maze, crosswind and drop', [{ z: 45, kind: 'drop' }, { z: 96, kind: 'crossing', wind: 2.8, phase: 0.5 }, { z: 190, kind: 'pocketMaze', side: -1, wind: 4.2 }], 2),
  section('D4', 3, 'opposed gates bracket a four-row zigzag', [{ z: 45, kind: 'pair' }, { z: 115, kind: 'zigzagMaze', side: -1, wind: -4.2, phase: 0.6 }, { z: 190, kind: 'pair', phase: 0.6 }], 2.3),
  section('D5', 3, 'four-row zigzag under crosswind', [{ z: 42, kind: 'zigzagMaze', side: -1, wind: 3.8 }, { z: 110, kind: 'crossing', wind: 3.0, phase: 0.9 }, { z: 182, kind: 'drop', side: -1, wind: -2.4 }], 2.6),
  section('D6', 4, 'counterthrust through a moving gate and drop', [{ z: 45, kind: 'crossing', side: -1, wind: -3.1, phase: 0.8 }, { z: 115, kind: 'drop', wind: 3.1 }, { z: 190, kind: 'pair', side: -1, phase: 0.7 }], 2.9),
  section('D7', 4, 'paired gates bracket a wind driven zigzag', [{ z: 45, kind: 'pair' }, { z: 110, kind: 'zigzagMaze', wind: -4.8, phase: 1.1 }, { z: 187, kind: 'pair', side: -1, phase: 0.8 }], 3.2),
  section('D8', 4, 'drop into the final branch maze', [{ z: 45, kind: 'drop', side: -1, wind: -3.2 }, { z: 110, kind: 'finaleMaze', side: -1, wind: 5.4, phase: 1.3 }, { z: 190, kind: 'pair', phase: 0.4 }], 3.5),
  section('D9', 5, 'final branch maze, crosswind, drop and timed pair', [{ z: 58, kind: 'finaleMaze', wind: 6.1, phase: 1.2 }, { z: 140, kind: 'drop', wind: 4.2 }, { z: 194, kind: 'pair', phase: 0.55 }], 3.8),
];
