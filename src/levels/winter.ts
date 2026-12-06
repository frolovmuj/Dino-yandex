import { createCourse } from '../game/course.ts';
import type { LevelDefinition } from './types.ts';
import { compileCourseLayout } from './compile-layout.ts';
import { WINTER_LAYOUT } from './layouts/winter.ts';

const definition = compileCourseLayout({ id: 'winter', startZ: 4,
  centerWaves: [{ amplitude: 4.5, wavelength: 26 }, { amplitude: 1.8, wavelength: 12 }],
  halfWidthBase: 7.8, halfWidthWave: { amplitude: 0.8, wavelength: 21 }, currentSpeed: 1.05,
}, WINTER_LAYOUT);

export const WINTER_LEVEL: LevelDefinition = {
  id: 'winter', order: 2, biomeId: 'winter', title: 'Таёжный сплав', regionLabel: 'ЗИМА',
  course: createCourse(definition),
};
