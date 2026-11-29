import { createCourse } from '../game/course.ts';
import type { CourseDefinition, LevelDefinition } from './types.ts';

const definition: CourseDefinition = {
  id: 'jungle', startZ: 4, checkpointZ: 115, finishZ: 238, length: 250,
  centerWaves: [{ amplitude: 4.2, wavelength: 22 }, { amplitude: 1.4, wavelength: 10 }],
  halfWidthBase: 8.2, halfWidthWave: { amplitude: 1, wavelength: 19 }, currentSpeed: 0.9,
  rocks: [
    { z: 36, offsetX: -3, radius: 1.6 }, { z: 54, offsetX: 3.3, radius: 1.7 },
    { z: 76, offsetX: -2.5, radius: 1.8 }, { z: 96, offsetX: 3, radius: 1.5 },
    { z: 136, offsetX: -3.2, radius: 1.7 }, { z: 151, offsetX: 3.2, radius: 1.6 },
    { z: 207, offsetX: -2.8, radius: 1.8 }, { z: 224, offsetX: 3, radius: 1.5 },
  ],
  gate: { z: 176, halfLength: 5, radius: 0.44, angularSpeed: 0.6 },
};

export const JUNGLE_LEVEL: LevelDefinition = {
  id: 'jungle', order: 2, biomeId: 'jungle', title: 'Бурная река', regionLabel: 'ДЖУНГЛИ',
  course: createCourse(definition),
};
