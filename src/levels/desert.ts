import { createCourse } from '../game/course.ts';
import type { LevelDefinition } from './types.ts';
import { compileCourseLayout } from './compile-layout.ts';
import { DESERT_LAYOUT } from './layouts/desert.ts';

const definition = compileCourseLayout({ id: 'desert', startZ: 4,
  centerWaves: [{ amplitude: 3.7, wavelength: 24 }, { amplitude: 1.7, wavelength: 11 }], halfWidthBase: 8.8, halfWidthWave: { amplitude: 1.1, wavelength: 17 }, currentSpeed: 0.65,
}, DESERT_LAYOUT);

export const DESERT_LEVEL: LevelDefinition = {
  id: 'desert', order: 1, biomeId: 'desert', title: 'Тихая заводь', regionLabel: 'КАНЬОН',
  course: createCourse(definition),
};
