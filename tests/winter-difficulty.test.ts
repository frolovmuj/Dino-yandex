import test from 'node:test';
import assert from 'node:assert/strict';
import { WINTER_LEVEL } from '../src/levels/index.ts';

const course = WINTER_LEVEL.course;
const { definition } = course;

test('winter keeps a free raft-width corridor every half metre', () => {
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
    assert.ok(best >= 1.7, `no 1.7 metre route at z=${z.toFixed(1)} (max ${best.toFixed(2)})`);
  }
});

function hasConnectedRoute(startZ: number, endZ: number): boolean {
  const step = 0.5;
  const xMin = -10, xMax = 10;
  const columns = Math.round((xMax - xMin) / step) + 1;
  const rows = Math.round((endZ - startZ) / step) + 1;
  const index = (x: number, z: number) => z * columns + x;
  const free = new Uint8Array(columns * rows);
  for (let zi = 0; zi < rows; zi++) {
    const z = startZ + zi * step;
    for (let xi = 0; xi < columns; xi++) {
      const x = xMin + xi * step;
      if (x > course.waterEdge(-1, z) + 1.15 && x < course.waterEdge(1, z) - 1.15 &&
        !course.rocks.some(rock => Math.hypot(rock.x - x, rock.z - z) < rock.radius + 1.15)) {
        free[index(xi, zi)] = 1;
      }
    }
  }
  const queue: number[] = [];
  const seen = new Uint8Array(free.length);
  for (let x = 0; x < columns; x++) if (free[index(x, 0)]) {
    const at = index(x, 0); queue.push(at); seen[at] = 1;
  }
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head]!;
    const zi = Math.floor(at / columns), xi = at % columns;
    if (zi === rows - 1) return true;
    for (const [nx, nz] of [[xi - 1, zi], [xi + 1, zi], [xi, zi - 1], [xi, zi + 1]]) {
      if (nx < 0 || nx >= columns || nz < 0 || nz >= rows) continue;
      const next = index(nx, nz);
      if (free[next] && !seen[next]) { seen[next] = 1; queue.push(next); }
    }
  }
  return false;
}

test('every authored winter maze has a connected route from entry to exit', () => {
  const mazes = definition.encounters!.filter(encounter => /Maze/i.test(`${encounter.id} ${encounter.hazardIds.join(' ')}`));
  assert.ok(mazes.length > 0);
  for (const maze of mazes) {
    assert.ok(hasConnectedRoute(maze.enterZ, maze.exitZ), `${maze.id} has no connected raft-width route`);
  }
});

test('W1 introduces the pendulum alone and the finale limits its added pressures', () => {
  const pendulum = course.pendulums.find(item => item.z < definition.sections![0]!.endZ);
  assert.ok(pendulum);
  assert.equal(course.shuttles.some(item => item.z >= definition.sections![0]!.startZ && item.z < definition.sections![0]!.endZ), false);
  const finale = definition.encounters!.find(item => item.id.startsWith('W5/') && item.hazardIds.some(id => id.includes('maze-exit-rotor')))!;
  assert.equal(finale.hazardIds.some(id => id.includes('crab')), false);
  assert.equal(finale.hazardIds.some(id => id.includes('pendulum')), false);
  assert.equal(definition.currentZones!.some(zone => finale.hazardIds.includes(zone.id)), false);
});


test('winter adds four distinct timing challenges without changing its length', () => {
  assert.equal(definition.finishZ, 1204);
  assert.equal(definition.encounters!.length, 19);
  assert.deepEqual(definition.sections!.map(section =>
    definition.encounters!.filter(item => item.id.startsWith(`${section.id}/`)).length), [3, 4, 4, 4, 4]);
  const hazards = (id: string) => definition.encounters!.find(item => item.id === id)!.hazardIds;
  assert.ok(hazards('W2/e2').some(id => id.endsWith('-ice-press')));
  assert.ok(hazards('W3/e2').some(id => id.endsWith('-icicle-arch')));
  assert.ok(hazards('W4/e2').some(id => id.endsWith('-drift-ice')));
  assert.ok(hazards('W5/e2').some(id => id.endsWith('-sawmill')));
  assert.equal(hazards('W5/e4').filter(id => id.includes('pair')).length, 4);
});
