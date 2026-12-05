import test from 'node:test';
import assert from 'node:assert/strict';
import { DESERT_LEVEL } from '../src/levels/desert.ts';

const course = DESERT_LEVEL.course;
const definition = course.definition;
const mazeEncounters = definition.encounters!.filter(encounter =>
  encounter.hazardIds.some(id => /-(pocketMaze|zigzagMaze|finaleMaze)-/.test(id)));

function findMazePath(encounter: typeof mazeEncounters[number]) {
  const step = 0.5;
  const offsets = Array.from({ length: 27 }, (_, i) => -6.5 + i * step);
  const zCount = Math.round((encounter.exitZ - encounter.enterZ) / step) + 1;
  const width = offsets.length, total = zCount * width;
  const visited = new Uint8Array(total), parent = new Int32Array(total).fill(-1), queue = new Int32Array(total);
  const mazeRocks = course.rocks.filter(rock => rock.z >= encounter.enterZ - 5 && rock.z <= encounter.exitZ + 5);
  const valid = (zi: number, xi: number) => {
    const z = encounter.enterZ + zi * step, x = course.center(z) + offsets[xi];
    if (x < course.waterEdge(-1, z) + 1.15 || x > course.waterEdge(1, z) - 1.15) return false;
    return !mazeRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + 1.15);
  };
  const edgeClear = (zi: number, xi: number, nz: number, nx: number) => {
    const subdivisions = zi === nz ? 2 : 4;
    for (let sample = 1; sample < subdivisions; sample++) {
      const t = sample / subdivisions, z = encounter.enterZ + (zi + (nz - zi) * t) * step;
      const offset = offsets[xi] + (offsets[nx] - offsets[xi]) * t;
      const x = course.center(z) + offset;
      if (x < course.waterEdge(-1, z) + 1.15 || x > course.waterEdge(1, z) - 1.15) return false;
      if (mazeRocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + 1.15)) return false;
    }
    return true;
  };
  const startX = offsets.findIndex(offset => Math.abs(offset) < 1e-9);
  assert.ok(valid(0, startX), `${encounter.id} centerline entry is open`);
  const start = startX, goalLayer = zCount - 1;
  queue[0] = start; visited[start] = 1;
  let head = 0, tail = 1, goal = -1;
  while (head < tail) {
    const node = queue[head++], zi = Math.floor(node / width), xi = node % width;
    if (zi === goalLayer) { goal = node; break; }
    const next: number[] = [];
    if (xi > 0) next.push(node - 1);
    if (xi + 1 < width) next.push(node + 1);
    if (zi < goalLayer) for (let dx = -2; dx <= 2; dx++) {
      const nx = xi + dx;
      if (nx >= 0 && nx < width) next.push((zi + 1) * width + nx);
    }
    for (const candidate of next) {
      if (visited[candidate]) continue;
      const nz = Math.floor(candidate / width), nx = candidate % width;
      if (!valid(nz, nx) || !edgeClear(zi, xi, nz, nx)) continue;
      visited[candidate] = 1; parent[candidate] = node; queue[tail++] = candidate;
    }
  }
  if (goal < 0) return null;
  const path: Array<{ z: number; offset: number }> = [];
  for (let node = goal; node >= 0; node = parent[node]!) {
    const zi = Math.floor(node / width), xi = node % width;
    path.push({ z: encounter.enterZ + zi * step, offset: offsets[xi] });
  }
  return path.reverse();
}

test('three named authored mazes connect their entries and exits with raft clearance', () => {
  const names = new Set(mazeEncounters.flatMap(encounter => encounter.hazardIds
    .map(id => id.match(/-(pocketMaze|zigzagMaze|finaleMaze)-/)?.[1]).filter((name): name is string => Boolean(name))));
  assert.deepEqual([...names].sort(), ['finaleMaze', 'pocketMaze', 'zigzagMaze']);
  assert.equal(mazeEncounters.length, 6);
  for (const encounter of mazeEncounters) {
    const path = findMazePath(encounter);
    assert.ok(path, `${encounter.id} has a connected route from entry to exit`);
    const values = path!.map(point => point.offset);
    assert.ok(Math.max(...values) - Math.min(...values) >= 4,
      `${encounter.id} requires a meaningful lateral shift`);
    const significant = values.filter(value => Math.abs(value) >= 2.5);
    assert.ok(significant.some((value, i) => i > 0 && Math.sign(value) !== Math.sign(significant[i - 1])),
      `${encounter.id} has a lateral reversal: ${significant.join(',')}`);
  }
});

test('maze walls use mixed pairs and triples within the model budget', () => {
  const rows = new Map<string, Set<string>>();
  for (const encounter of mazeEncounters) for (const id of encounter.hazardIds) {
    const match = id.match(/(pocketMaze|zigzagMaze|finaleMaze)-r(\d+)-(center|inner|outer)$/);
    if (!match) continue;
    const key = `${encounter.id}:${match[1]}:${match[2]}`;
    const group = rows.get(key) ?? new Set<string>(); group.add(match[3]!); rows.set(key, group);
  }
  const sizes = [...rows.values()].map(group => group.size);
  assert.ok(sizes.includes(2), 'maze has double rock walls');
  assert.ok(sizes.includes(3), 'maze has triple rock walls');
  assert.ok(definition.rocks.length >= 120 && definition.rocks.length <= 150);
});
