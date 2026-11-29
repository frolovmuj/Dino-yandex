import { createCourse } from '../game/course.ts';
import type { CourseDefinition, LevelDefinition } from './types.ts';

const definition: CourseDefinition = {
  id: 'winter', startZ: 4, checkpointZ: 125, finishZ: 258, length: 270,
  centerWaves: [{ amplitude: 4.5, wavelength: 26 }, { amplitude: 1.8, wavelength: 12 }],
  halfWidthBase: 7.8, halfWidthWave: { amplitude: 0.8, wavelength: 21 }, currentSpeed: 1.05,
  rocks: [
    { z: 38, offsetX: -2.8, radius: 1.7 }, { z: 58, offsetX: 2.8, radius: 1.8 },
    { z: 81, offsetX: -2.6, radius: 1.7 }, { z: 104, offsetX: 2.7, radius: 1.6 },
    { z: 146, offsetX: -2.7, radius: 1.8 }, { z: 168, offsetX: 2.8, radius: 1.6 },
    { z: 226, offsetX: -2.7, radius: 1.8 }, { z: 244, offsetX: 2.8, radius: 1.5 },
  ],
  gate: { z: 196, halfLength: 4.8, radius: 0.44, angularSpeed: 0.65 },
};

export const WINTER_LEVEL: LevelDefinition = {
  id: 'winter', order: 3, biomeId: 'winter', title: 'Таёжный сплав', regionLabel: 'ЗИМА',
  course: createCourse(definition),
};
