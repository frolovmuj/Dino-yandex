import { createCourse } from '../game/course.ts';
import type { CourseDefinition, GateDefinition, LevelDefinition } from './types.ts';

// Both bearings sit near the banks. Later pairs sweep further into the middle.
function gatePair(z: number, offset: number, arm: number, speed: number, phase = 0): GateDefinition[] {
  const gate = { z, halfLength: arm, radius: 0.44, angularSpeed: speed };
  return [{ ...gate, offsetX: -offset, phase }, { ...gate, offsetX: offset, phase: -phase, reverse: true }];
}

const definition: CourseDefinition = {
  id: 'desert', startZ: 4, checkpointZ: 105, finishZ: 1738, length: 1754,
  additionalCheckpoints: [326, 600, 872, 1112, 1358, 1568],
  centerWaves: [{ amplitude: 3.7, wavelength: 24 }, { amplitude: 1.7, wavelength: 11 }],
  halfWidthBase: 8.8, halfWidthWave: { amplitude: 1.1, wavelength: 17 }, currentSpeed: 0.65,
  rocks: [
    { z: 32, offsetX: 2, radius: 1.65 }, { z: 63, offsetX: -2.8, radius: 1.55 },
    { z: 97, offsetX: 4.2, radius: 1.5 }, { z: 124, offsetX: -2.8, radius: 1.8 },
    { z: 136, offsetX: 3.7, radius: 1.65 }, { z: 209, offsetX: 3.6, radius: 1.35 },
    { z: 236, offsetX: -1.6, radius: 2.2 }, { z: 256, offsetX: 2, radius: 2.35 },
    { z: 278, offsetX: -2.3, radius: 2 }, { z: 304, offsetX: 0.8, radius: 2.2 },
    { z: 357, offsetX: -2.5, radius: 2.2 }, { z: 416, offsetX: 2.3, radius: 1.9 },
    { z: 451, offsetX: -1.8, radius: 2.3 }, { z: 523, offsetX: 1.2, radius: 2.1 },
    { z: 572, offsetX: -1.5, radius: 2.25 }, { z: 625, offsetX: 2, radius: 2.3 },
    { z: 718, offsetX: -2, radius: 2.1 }, { z: 751, offsetX: 1.7, radius: 2.35 },
    { z: 842, offsetX: -2.2, radius: 2.25 }, { z: 901, offsetX: 1.1, radius: 2.1 },
    { z: 964, offsetX: -1.6, radius: 2.3 }, { z: 1002, offsetX: 1.5, radius: 2.2 },
    { z: 1084, offsetX: -2.2, radius: 2.25 }, { z: 1151, offsetX: 2.4, radius: 2.4 },
    { z: 1245, offsetX: -1.4, radius: 2.2 }, { z: 1329, offsetX: 2.3, radius: 2.35 },
    { z: 1393, offsetX: -2, radius: 2.2 }, { z: 1487, offsetX: 1.6, radius: 2.3 },
    { z: 1543, offsetX: -1.6, radius: 2.1 }, { z: 1603, offsetX: 2.4, radius: 2 },
    { z: 1667, offsetX: -2.4, radius: 2.3 },
  ],
  blowers: [
    { z: 48, halfSpan: 6, acceleration: -2.2 },
    { z: 190, halfSpan: 7, acceleration: 2.7 },
    { z: 430, halfSpan: 7, acceleration: -3.1 }, { z: 488, halfSpan: 7, acceleration: 3.2 },
    { z: 662, halfSpan: 8, acceleration: -3.2 }, { z: 694, halfSpan: 6, acceleration: 3.4 },
    { z: 822, halfSpan: 7, acceleration: -3.5 }, { z: 985, halfSpan: 8, acceleration: 3.5 },
    { z: 1176, halfSpan: 7, acceleration: 3.4 }, { z: 1279, halfSpan: 8, acceleration: -3.8 },
    { z: 1418, halfSpan: 7, acceleration: -3.6 }, { z: 1507, halfSpan: 8, acceleration: 3.7 },
    { z: 1618, halfSpan: 6, acceleration: -3.3 }, { z: 1699, halfSpan: 9, acceleration: 4.1 },
  ],
  chasms: [
    { startZ: 72, endZ: 92, side: -1, reach: 0.88 },
    { startZ: 180, endZ: 204, side: 1, reach: 1.12 },
    { startZ: 472, endZ: 502, side: 1, reach: 1.02 },
    { startZ: 647, endZ: 676, side: -1, reach: 1.08 },
    { startZ: 679, endZ: 705, side: 1, reach: 0.88 },
    { startZ: 805, endZ: 835, side: -1, reach: 1.12 },
    { startZ: 1014, endZ: 1040, side: 1, reach: 1.16 },
    { startZ: 1164, endZ: 1193, side: 1, reach: 1.17 },
    { startZ: 1264, endZ: 1294, side: -1, reach: 1.17 },
    { startZ: 1404, endZ: 1433, side: -1, reach: 1.2 },
    { startZ: 1494, endZ: 1523, side: 1, reach: 1.24 },
    { startZ: 1683, endZ: 1714, side: 1, reach: 1.25 },
  ],
  gate: { z: 162, halfLength: 5.3, radius: 0.44, angularSpeed: 0.58 },
  additionalGates: [
    ...gatePair(385, 5.7, 3.25, 0.62),
    { z: 548, offsetX: 1.6, halfLength: 4.3, radius: 0.44, angularSpeed: 0.7 },
    ...gatePair(781, 5.6, 3.65, 0.76, 0.7),
    ...gatePair(931, 5.6, 3.85, 0.8),
    { z: 1057, offsetX: -2, halfLength: 4.6, radius: 0.44, angularSpeed: 0.83, reverse: true },
    ...gatePair(1214, 5.65, 4.05, 0.9),
    ...gatePair(1310, 5.7, 4.2, 0.87, 0.6),
    ...gatePair(1457, 5.65, 4.15, 0.95),
    ...gatePair(1644, 5.75, 4.55, 1.05, 0.55),
  ],
};

export const DESERT_LEVEL: LevelDefinition = {
  id: 'desert', order: 1, biomeId: 'desert', title: 'Тихая заводь', regionLabel: 'КАНЬОН',
  course: createCourse(definition),
};
