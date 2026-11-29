import type { CourseDefinition, CourseRuntime, Rock as RuntimeRock, Segment } from '../levels/types.ts';

export function createCourse(definition: CourseDefinition): CourseRuntime {
  const fail = (field: string): never => { throw new Error(`Invalid course field: ${field}`); };
  const finite = (value: number, field: string) => {
    if (!Number.isFinite(value)) fail(field);
  };
  finite(definition.startZ, 'startZ');
  finite(definition.checkpointZ, 'checkpointZ');
  finite(definition.finishZ, 'finishZ');
  finite(definition.length, 'length');
  finite(definition.halfWidthBase, 'halfWidthBase');
  finite(definition.currentSpeed, 'currentSpeed');
  if (definition.currentSpeed < 0) fail('currentSpeed');
  if (!(0 <= definition.startZ && definition.startZ < definition.checkpointZ &&
    definition.checkpointZ < definition.finishZ && definition.finishZ < definition.length)) fail('checkpointZ');

  for (const [index, wave] of definition.centerWaves.entries()) {
    finite(wave.amplitude, `centerWaves[${index}].amplitude`);
    finite(wave.wavelength, `centerWaves[${index}].wavelength`);
    if (wave.wavelength <= 0) fail(`centerWaves[${index}].wavelength`);
  }
  finite(definition.halfWidthWave.amplitude, 'halfWidthWave.amplitude');
  finite(definition.halfWidthWave.wavelength, 'halfWidthWave.wavelength');
  if (definition.halfWidthWave.wavelength <= 0) fail('halfWidthWave.wavelength');
  if (definition.halfWidthBase - Math.abs(definition.halfWidthWave.amplitude) <= 2.3) fail('halfWidthBase');

  const center = (z: number) => definition.centerWaves.reduce(
    (sum, wave) => sum + wave.amplitude * Math.sin((z - definition.startZ) / wave.wavelength), 0,
  );
  const halfWidth = (z: number) => definition.halfWidthBase +
    definition.halfWidthWave.amplitude * Math.sin(z / definition.halfWidthWave.wavelength);
  const rocks: RuntimeRock[] = definition.rocks.map((rock, index) => {
    finite(rock.offsetX, `rocks[${index}].offsetX`);
    finite(rock.z, `rocks[${index}].z`);
    finite(rock.radius, `rocks[${index}].radius`);
    if (rock.radius <= 0) fail(`rocks[${index}].radius`);
    if (!(rock.z > definition.startZ && rock.z < definition.finishZ)) fail(`rocks[${index}].z`);
    if (Math.abs(rock.offsetX) + rock.radius > halfWidth(rock.z)) fail(`rocks[${index}].offsetX`);
    return { x: center(rock.z) + rock.offsetX, z: rock.z, radius: rock.radius };
  });

  if (definition.gate) {
    const gate = definition.gate;
    finite(gate.z, 'gate.z');
    finite(gate.halfLength, 'gate.halfLength');
    finite(gate.radius, 'gate.radius');
    finite(gate.angularSpeed, 'gate.angularSpeed');
    if (gate.halfLength <= 0) fail('gate.halfLength');
    if (gate.radius <= 0) fail('gate.radius');
    if (gate.angularSpeed < 0) fail('gate.angularSpeed');
    const clearance = gate.halfLength + gate.radius;
    if (!(gate.z - clearance > definition.checkpointZ && gate.z + clearance < definition.finishZ)) fail('gate.z');
  }

  const gateSegment = (elapsed: number): Segment | null => {
    const gate = definition.gate;
    if (!gate) return null;
    const angle = elapsed * gate.angularSpeed;
    const dx = Math.cos(angle) * gate.halfLength;
    const dz = Math.sin(angle) * gate.halfLength;
    const cx = center(gate.z);
    return { ax: cx - dx, az: gate.z - dz, bx: cx + dx, bz: gate.z + dz };
  };
  return { definition, rocks, center, halfWidth, gateSegment };
}
