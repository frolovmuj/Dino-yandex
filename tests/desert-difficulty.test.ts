import test from 'node:test';
import assert from 'node:assert/strict';
import { DESERT_LEVEL } from '../src/levels/desert.ts';

const course = DESERT_LEVEL.course;
const definition = course.definition;
const authoredRocks = definition.rocks as readonly (typeof definition.rocks[number] & { id: string })[];

test('the desert presents alternating rock screens and a rotor from the opening sections', () => {
  const compounds = definition.encounters!.filter(encounter =>
    encounter.hazardIds.some(id => id.includes('weave-center') || id.includes('cross-center') || id.includes('Maze-r')));
  assert.ok(compounds.length >= 12);
  assert.ok(compounds.some(encounter => encounter.enterZ < definition.checkpointZ));
  assert.ok(compounds.every(encounter => encounter.hazardIds.some(id => id.includes('center0') || id.includes('Maze-r1-center')) &&
    encounter.hazardIds.some(id => id.includes('bank0') || id.includes('Maze-r1-inner'))));
  assert.ok(definition.sections!.slice(3).every(section => section.intensity >= 4));
  assert.ok(course.gates.every(gate => gate.halfLength * gate.angularSpeed <= 10));
  assert.ok(course.shuttles.length >= 10, 'the course includes patrol crabs');
  assert.ok(course.pendulums.length >= 6, 'the course includes swinging totems');
  assert.ok(definition.blowers!.some(blower => blower.pulse !== undefined), 'the course includes pulsing wind');
  assert.ok((definition.currentZones?.length ?? 0) >= 5, 'the course includes fast water zones');
  assert.ok(Math.max(...definition.blowers!.map(fan => Math.abs(fan.acceleration))) >= 6.0);
  assert.ok(Math.max(...definition.blowers!.map(fan => Math.abs(fan.acceleration))) <= 6.2);
  for (const prefix of ['D1/e1-weave', 'D2/e2-cross']) {
    assert.ok(definition.rocks.filter(rock => (rock as typeof rock & { id: string }).id.startsWith(prefix)).length >= 9,
      `${prefix} has three early rocks in each of its first rows`);
  }
});

test('each rock screen closes the center and one bank while leaving a broad raft-center passage', () => {
  for (const encounter of definition.encounters!.filter(item =>
    item.hazardIds.some(id => id.includes('weave-center') || id.includes('cross-center')))) {
    const centers = encounter.hazardIds.filter(id => id.includes('-center'));
    for (const centerId of centers) {
      const centerIndex = authoredRocks.findIndex(rock => rock.id === centerId);
      const centerRock = course.rocks[centerIndex];
      assert.ok(centerRock, `${centerId} exists`);
      const z = centerRock.z;
      const row = encounter.hazardIds.map(id => {
        const index = authoredRocks.findIndex(rock => id === rock.id);
        return index < 0 ? undefined : { ...course.rocks[index]!, id };
      }).filter((rock): rock is NonNullable<typeof rock> => rock !== undefined && rock.z === z);
      const minX = course.waterEdge(-1, z) + 1.15;
      const maxX = course.waterEdge(1, z) - 1.15;
      const intervals = row.map(rock => [rock.x - rock.radius - 1.15, rock.x + rock.radius + 1.15] as const)
        .sort((a, b) => a[0] - b[0]);
      let cursor = minX;
      const openings: number[] = [];
      for (const [left, right] of intervals) {
        if (left > cursor) openings.push(left - cursor);
        cursor = Math.max(cursor, right);
      }
      if (cursor < maxX) openings.push(maxX - cursor);
      assert.ok(openings.filter(width => width >= 1.7).length === 1,
        `${centerId} leaves one usable route, got ${openings.map(x => x.toFixed(2))}`);
      assert.ok(Math.max(...openings) >= 3.9, `${centerId} passage remains broad for the raft center`);
      assert.ok(intervals.some(([left, right]) => left <= course.center(z) && right >= course.center(z)),
        `${centerId} blocks a center-following trajectory`);
    }
  }
});

test('every half-metre course slice has at least a 1.7 metre rock-free raft-center opening', () => {
  for (let z = definition.startZ; z < definition.finishZ; z += 0.5) {
    const minX = course.waterEdge(-1, z) + 1.15;
    const maxX = course.waterEdge(1, z) - 1.15;
    let best = 0, open = 0;
    for (let x = minX; x <= maxX; x += 0.1) {
      const blocked = course.rocks.some(rock => Math.hypot(rock.x - x, rock.z - z) < rock.radius + 1.15);
      if (blocked) { best = Math.max(best, open); open = 0; }
      else open += 0.1;
    }
    best = Math.max(best, open);
    assert.ok(best >= 1.7, `no 1.7 metre raft-center route at z=${z.toFixed(1)} (max ${best.toFixed(2)})`);
  }
});

test('the finale retains the opposed final gate pair and its timing phase', () => {
  const paired = course.gates.filter((gate, index) => course.gates[index + 1]?.z === gate.z);
  assert.ok(paired.length >= 6);
  const last = paired.at(-1)!;
  assert.equal(last.z, definition.sections!.at(-1)!.startZ + 194);
});
