import test from 'node:test';
import assert from 'node:assert/strict';
import { compileCourseLayout } from '../src/levels/compile-layout.ts';
import { validateCourseLayout } from '../src/levels/validate-layout.ts';
import { createCourse } from '../src/game/course.ts';
import type { CourseBase, CourseSection } from '../src/levels/layout-types.ts';

const base: CourseBase = { id: 'desert', startZ: 4, centerWaves: [], halfWidthBase: 8,
  halfWidthWave: { amplitude: 0, wavelength: 20 }, currentSpeed: 0.65 };
const section = (id: string): CourseSection => ({ id, span: 240, intensity: 1,
  skill: 'steering', rocks: [], gates: [], blowers: [], chasms: [], encounters: [] });
const gate = { id: 'gate', z: 80, halfLength: 5, radius: 0.44, angularSpeed: 0.5 };

test('compiles coordinates, checkpoints and encounter references without mutation', () => {
  const sections: CourseSection[] = [{ ...section('D1'), gates: [gate] }, {
    ...section('D2'), rocks: [{ id: 'rock', z: 30, offsetX: 0, radius: 1 }],
    encounters: [{ id: 'slalom', enterZ: 20, exitZ: 40, entryOffsetX: 3, hazardIds: ['rock'] }],
  }];
  const original = structuredClone(sections);
  const definition = compileCourseLayout(base, sections);
  assert.equal(definition.rocks[0].z, 274);
  assert.equal(definition.checkpointZ, 244);
  assert.equal(definition.finishZ, 484);
  assert.equal(definition.length, 500);
  assert.deepEqual(definition.additionalCheckpoints, []);
  assert.deepEqual(definition.encounters![0], { id: 'D2/slalom', enterZ: 264,
    exitZ: 284, entryOffsetX: 3, hazardIds: ['D2/rock'] });
  assert.equal(createCourse(definition).gates[0].z, 84);
  assert.deepEqual(sections, original);
});

test('invalid sections and references identify the offending field', () => {
  assert.throws(() => compileCourseLayout(base, []), /sections/);
  assert.throws(() => compileCourseLayout(base, [section('D1'), section('D1')]), /D1.id/);
  for (const span of [0, 239, NaN]) {
    assert.throws(() => compileCourseLayout(base, [{ ...section('D1'), span } as CourseSection, section('D2')]), /D1.span/);
  }
  assert.throws(() => compileCourseLayout(base, [{ ...section('D1'), encounters: [
    { id: 'missing', enterZ: 20, exitZ: 50, entryOffsetX: 0, hazardIds: ['unknown'] },
  ] }, section('D2')]), /D1.missing.hazardIds/);
  assert.throws(() => compileCourseLayout(base, [{ ...section('D1'), rocks: [
    { id: 'outside', z: 241, offsetX: 0, radius: 1 },
  ] }, section('D2')]), /D1\/outside/);
});

test('safe boundaries include full rotating sweep and all static extents', () => {
  for (const z of [20, 25]) {
    const sections = [section('D1'), { ...section('D2'), gates: [{ ...gate, z }] }];
    if (z === 20) assert.throws(() => compileCourseLayout(base, sections), /D2\/gate/);
    else assert.doesNotThrow(() => createCourse(compileCourseLayout(base, sections)));
  }
  for (const obstacle of [
    { rocks: [{ id: 'rock', offsetX: 0, z: 19, radius: 2 }] },
    { blowers: [{ id: 'wind', z: 20, halfSpan: 4, acceleration: 2 }] },
    { chasms: [{ id: 'gap', startZ: 10, endZ: 30, side: 1 as const, reach: 0.5 }] },
  ]) assert.throws(() => compileCourseLayout(base, [section('D1'), { ...section('D2'), ...obstacle }]), /safe zone/);
});

test('nonfinite values fail through validation and the normal runtime entry', () => {
  const definition = compileCourseLayout(base, [section('D1'), section('D2')]);
  const invalid = { ...definition, additionalCheckpoints: [NaN] };
  assert.equal(validateCourseLayout(invalid)[0].code, 'finite');
  assert.throws(() => createCourse(invalid), /additionalCheckpoints/);
  assert.throws(() => compileCourseLayout(base, [{ ...section('D1'), blowers: [
    { id: 'wind', z: 50, halfSpan: Infinity, acceleration: 2 },
  ] }, section('D2')]), /halfSpan/);
});
