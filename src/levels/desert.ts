import { createCourse } from '../game/course.ts';
import type { CourseDefinition, LevelDefinition } from './types.ts';

const definition: CourseDefinition = {
  id: 'desert', startZ: 4, checkpointZ: 105, finishZ: 218, length: 230,
  centerWaves: [{ amplitude: 3.7, wavelength: 24 }, { amplitude: 1.7, wavelength: 11 }],
  halfWidthBase: 8.8, halfWidthWave: { amplitude: 1.1, wavelength: 17 }, currentSpeed: 0.65,
  rocks: [
    { z: 37, offsetX: -3.6, radius: 1.65 }, { z: 47, offsetX: 3.2, radius: 1.9 },
    { z: 68, offsetX: -1, radius: 2.1 }, { z: 82, offsetX: 4.5, radius: 1.5 },
    { z: 126, offsetX: -3.4, radius: 1.8 }, { z: 137, offsetX: 3.6, radius: 1.65 },
    { z: 191, offsetX: -1.5, radius: 2.1 }, { z: 202, offsetX: 4.2, radius: 1.2 },
  ],
  gate: { z: 162, halfLength: 5.3, radius: 0.44, angularSpeed: 0.55 },
};

export const DESERT_LEVEL: LevelDefinition = {
  id: 'desert', order: 1, biomeId: 'desert', title: 'Тихая заводь', regionLabel: 'КАНЬОН',
  course: createCourse(definition),
};
