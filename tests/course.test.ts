import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse } from '../src/game/course.ts';
import type { CourseDefinition } from '../src/levels/types.ts';
import { DESERT_LEVEL } from '../src/levels/desert.ts';

test('desert runtime reproduces its explicit course definition', () => {
  const course = DESERT_LEVEL.course, { definition } = course;
  assert.equal(definition.startZ, 4);
  assert.equal(definition.checkpointZ, 244);
  assert.ok(definition.finishZ - definition.startZ >= 4 * 60 * 7.2);
  assert.ok(definition.length > definition.finishZ);
  assert.equal(definition.currentSpeed, 0.65);
  assert.equal(definition.gate?.z, 144);
  for (const z of [4, 37, 105, 162, 218]) {
    const center = definition.centerWaves.reduce((sum, wave) => sum + wave.amplitude * Math.sin((z - definition.startZ) / wave.wavelength), 0);
    const halfWidth = definition.halfWidthBase + definition.halfWidthWave.amplitude * Math.sin(z / definition.halfWidthWave.wavelength);
    assert.ok(Math.abs(course.center(z) - center) < 1e-12);
    assert.ok(Math.abs(course.halfWidth(z) - halfWidth) < 1e-12);
  }
  for (const elapsed of [0, 1, 10]) {
    const actual = course.gateSegment(elapsed)!;
    const gate = definition.gate!;
    const angle = (gate.phase ?? 0) + elapsed * gate.angularSpeed * (gate.reverse ? -1 : 1);
    const dx = Math.cos(angle) * gate.halfLength, dz = Math.sin(angle) * gate.halfLength, cx = course.center(gate.z) + (gate.offsetX ?? 0);
    assert.deepEqual(actual, { ax: cx - dx, az: gate.z - dz, bx: cx + dx, bz: gate.z + dz });
  }
  assert.equal(course.gateSegment(0) !== null, true);
  assert.equal(definition.gate?.radius, 0.44);
  assert.equal(course.rocks.length, definition.rocks.length);
  for (const [index, rock] of course.rocks.entries()) {
    const spec = definition.rocks[index]!;
    assert.equal(rock.z, spec.z); assert.equal(rock.radius, spec.radius);
    assert.equal(rock.x, course.center(spec.z) + spec.offsetX);
  }
});

const validDefinition = (): CourseDefinition => ({
  id: 'desert', startZ: 4, checkpointZ: 105, finishZ: 218, length: 230,
  centerWaves: [{ amplitude: 3, wavelength: 24 }],
  halfWidthBase: 8, halfWidthWave: { amplitude: 1, wavelength: 17 }, currentSpeed: 0.65,
  rocks: [{ offsetX: 0, z: 37, radius: 1 }],
  gate: { z: 162, halfLength: 5, radius: 0.44, angularSpeed: 0.55 },
});

test('invalid course definitions fail with the invalid field name', () => {
  const invalid: Array<[string, (d: CourseDefinition) => void]> = [
    ['centerWaves[0].amplitude', d => { d.centerWaves = [{ amplitude: NaN, wavelength: 24 }]; }],
    ['halfWidthWave.amplitude', d => { d.halfWidthWave = { amplitude: Infinity, wavelength: 17 }; }],
    ['centerWaves[0].wavelength', d => { d.centerWaves = [{ amplitude: 1, wavelength: 0 }]; }],
    ['gate.radius', d => { d.gate = { ...d.gate!, radius: 0 }; }],
    ['gate.halfLength', d => { d.gate = { ...d.gate!, halfLength: -1 }; }],
    ['currentSpeed', d => { d.currentSpeed = -1; }],
    ['gate.angularSpeed', d => { d.gate = { ...d.gate!, angularSpeed: -1 }; }],
    ['halfWidthBase', d => { d.halfWidthBase = 2; d.halfWidthWave = { amplitude: 1, wavelength: 17 }; }],
    ['checkpointZ', d => { d.checkpointZ = d.startZ; }],
    ['rocks[0].offsetX', d => { d.rocks = [{ offsetX: 99, z: 37, radius: 1 }]; }],
    ['gate.z', d => { d.gate = { ...d.gate!, z: 110 }; }],
    ['gate.z', d => { d.gate = { ...d.gate!, z: 215 }; }],
  ];
  for (const [field, mutate] of invalid) {
    const definition = validDefinition();
    mutate(definition);
    assert.throws(() => createCourse(definition), new RegExp(field.replace(/[.[\]']/g, '\\$&')));
  }
});
