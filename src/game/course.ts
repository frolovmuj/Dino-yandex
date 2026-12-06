import { HANGING_LOG, hangingLogGeometry } from './pendulum-geometry.ts';
import type {
  BankSide, CourseDefinition, CourseRuntime, PendulumHazard, Rock as RuntimeRock, RotatingGate, ShuttleHazard,
} from '../levels/types.ts';
import { validateCourseLayout } from '../levels/validate-layout.ts';

export function createCourse(definition: CourseDefinition): CourseRuntime {
  const issue = validateCourseLayout(definition)[0];
  if (issue) throw new Error(`Invalid course field: ${issue.path} (${issue.code})`);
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
  const checkpoints = [definition.checkpointZ, ...(definition.additionalCheckpoints ?? [])];
  for (let i = 1; i < checkpoints.length; i++) {
    if (!(checkpoints[i] > checkpoints[i - 1] && checkpoints[i] < definition.finishZ)) fail('additionalCheckpoints');
  }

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
  const blowers = definition.blowers ?? [];
  for (const [i, fan] of blowers.entries()) {
    finite(fan.acceleration, `blowers[${i}].acceleration`);
    if (!(fan.halfSpan > 0 && fan.z - fan.halfSpan > definition.startZ &&
      fan.z + fan.halfSpan < definition.finishZ)) fail(`blowers[${i}]`);
  }
  const blowerFactorAt = (index: number, elapsed = 0) => {
    const pulse = blowers[index]?.pulse;
    if (!pulse) return 1;
    const { period, phase = 0, floor } = pulse;
    return floor + (1 - floor) * (0.5 + 0.5 * Math.sin((2 * Math.PI * elapsed) / period + phase));
  };
  const windAt = (z: number, elapsed = 0) => {
    let acceleration = 0;
    for (const [i, fan] of blowers.entries()) {
      const distance = Math.abs(z - fan.z) / fan.halfSpan;
      if (distance < 1) acceleration += fan.acceleration * blowerFactorAt(i, elapsed) * (1 - distance * distance);
    }
    return acceleration;
  };
  const currentZones = definition.currentZones ?? [];
  const currentAt = (z: number) => {
    const zone = currentZones.find(item => z >= item.startZ && z <= item.endZ);
    if (!zone) return definition.currentSpeed;
    const blend = zone.blend ?? 8;
    const factor = blend > 0
      ? Math.max(0, Math.min(1, (z - zone.startZ) / blend, (zone.endZ - z) / blend))
      : 1;
    return definition.currentSpeed + (zone.speed - definition.currentSpeed) * factor;
  };
  const chasms = definition.chasms ?? [];
  const minHalfWidth = definition.halfWidthBase - Math.abs(definition.halfWidthWave.amplitude);
  for (const [i, gap] of chasms.entries()) {
    if (!(gap.startZ > definition.startZ && gap.endZ > gap.startZ && gap.endZ < definition.finishZ &&
      checkpoints.every(z => gap.endZ < z || gap.startZ > z) &&
      (gap.side === -1 || gap.side === 1) && gap.reach > 0 && (2 - gap.reach) * minHalfWidth > 2.3)) {
      fail(`chasms[${i}]`);
    }
    if (chasms.slice(0, i).some(other => other.startZ < gap.endZ && other.endZ > gap.startZ)) fail(`chasms[${i}]`);
  }
  const waterEdge = (side: BankSide, z: number) => {
    const gap = chasms.find(g => g.side === side && z > g.startZ && z < g.endZ);
    let reach = 0;
    if (gap) {
      const t = (z - gap.startZ) / (gap.endZ - gap.startZ);
      const ramp = Math.min(1, 4 * t, 4 * (1 - t));
      const rim = 0.94 + 0.06 * Math.sin(t * Math.PI * 3);
      reach = gap.reach * ramp * (2 - ramp) * rim;
    }
    return center(z) + side * halfWidth(z) * (1 - reach);
  };
  const rocks: RuntimeRock[] = definition.rocks.map((rock, index) => {
    finite(rock.offsetX, `rocks[${index}].offsetX`);
    finite(rock.z, `rocks[${index}].z`);
    finite(rock.radius, `rocks[${index}].radius`);
    if (rock.radius <= 0) fail(`rocks[${index}].radius`);
    if (!(rock.z > definition.startZ && rock.z < definition.finishZ)) fail(`rocks[${index}].z`);
    if (Math.abs(rock.offsetX) + rock.radius > halfWidth(rock.z)) fail(`rocks[${index}].offsetX`);
    return { x: center(rock.z) + rock.offsetX, z: rock.z, radius: rock.radius };
  });

  const gateDefinitions = [...(definition.gate ? [definition.gate] : []), ...(definition.additionalGates ?? [])];
  const gates = gateDefinitions.map((gate): RotatingGate => {
    finite(gate.z, 'gate.z');
    finite(gate.halfLength, 'gate.halfLength');
    finite(gate.radius, 'gate.radius');
    finite(gate.angularSpeed, 'gate.angularSpeed');
    if (gate.halfLength <= 0) fail('gate.halfLength');
    if (gate.radius <= 0) fail('gate.radius');
    if (gate.angularSpeed < 0) fail('gate.angularSpeed');
    finite(gate.phase ?? 0, 'gate.phase');
    const offset = gate.offsetX ?? 0;
    if (!(Math.abs(offset) + gate.radius < halfWidth(gate.z))) fail('gate.offsetX');
    const clearance = gate.halfLength + gate.radius;
    if (!(gate.z - clearance > definition.startZ + 1.15 && gate.z + clearance < definition.finishZ &&
      checkpoints.every(z => Math.abs(z - gate.z) > clearance + 1.15))) fail('gate.z');
    const x = center(gate.z) + offset;
    const angleAt = (elapsed: number) => (gate.phase ?? 0) + elapsed * gate.angularSpeed * (gate.reverse ? -1 : 1);
    return { ...gate, x, angleAt, segmentAt(elapsed) {
      const angle = angleAt(elapsed);
      const dx = Math.cos(angle) * gate.halfLength, dz = Math.sin(angle) * gate.halfLength;
      return { ax: x - dx, az: gate.z - dz, bx: x + dx, bz: gate.z + dz };
    } };
  });
  const shuttles: ShuttleHazard[] = (definition.shuttles ?? []).map((shuttle, index) => {
    finite(shuttle.z, `shuttles[${index}].z`);
    finite(shuttle.radius, `shuttles[${index}].radius`);
    finite(shuttle.amplitudeX, `shuttles[${index}].amplitudeX`);
    finite(shuttle.period, `shuttles[${index}].period`);
    finite(shuttle.phase ?? 0, `shuttles[${index}].phase`);
    const offset = shuttle.offsetX ?? 0;
    if (Math.abs(offset) + shuttle.amplitudeX + shuttle.radius > halfWidth(shuttle.z)) {
      fail(`shuttles[${index}].offsetX`);
    }
    const x = center(shuttle.z) + offset;
    const phase = shuttle.phase ?? 0;
    return { ...shuttle, x,
      xAt: elapsed => x + shuttle.amplitudeX * Math.sin((2 * Math.PI * elapsed) / shuttle.period + phase),
      speedAt: elapsed => shuttle.amplitudeX * (2 * Math.PI / shuttle.period) *
        Math.cos((2 * Math.PI * elapsed) / shuttle.period + phase) };
  });
  const pendulums: PendulumHazard[] = (definition.pendulums ?? []).map((pendulum, index) => {
    finite(pendulum.z, `pendulums[${index}].z`);
    finite(pendulum.halfLength, `pendulums[${index}].halfLength`);
    finite(pendulum.radius, `pendulums[${index}].radius`);
    finite(pendulum.amplitudeAngle, `pendulums[${index}].amplitudeAngle`);
    finite(pendulum.period, `pendulums[${index}].period`);
    finite(pendulum.meanAngle ?? 0, `pendulums[${index}].meanAngle`);
    finite(pendulum.phase ?? 0, `pendulums[${index}].phase`);
    const x = center(pendulum.z) + (pendulum.offsetX ?? 0);
    const phase = pendulum.phase ?? 0;
    const angleAt = (elapsed: number) => (pendulum.meanAngle ?? 0) +
      pendulum.amplitudeAngle * Math.sin((2 * Math.PI * elapsed) / pendulum.period + phase);
    return { ...pendulum, ...(pendulum.motion === 'hanging-log' ? { radius: HANGING_LOG.radius } : {}), x, angleAt, segmentAt(elapsed) {
      const angle = angleAt(elapsed);
      if (pendulum.motion === 'hanging-log') {
        const body = hangingLogGeometry(x, pendulum.z, pendulum.halfLength, angle);
        return { ax: body.centerX - body.halfWidthX, az: body.centerZ,
          bx: body.centerX + body.halfWidthX, bz: body.centerZ };
      }
      const dx = Math.cos(angle) * pendulum.halfLength, dz = Math.sin(angle) * pendulum.halfLength;
      return { ax: x - dx, az: pendulum.z - dz, bx: x + dx, bz: pendulum.z + dz };
    } };
  });
  return { definition, rocks, gates, shuttles, pendulums, checkpoints, center, halfWidth, waterEdge,
    windAt, blowerFactorAt, currentAt,
    gateSegment: elapsed => gates[0]?.segmentAt(elapsed) ?? null };
}
