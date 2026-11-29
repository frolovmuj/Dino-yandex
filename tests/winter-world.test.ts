import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createWorld } from '../src/scene/world.ts';
import { qualitySettings } from '../src/scene/look.ts';
import { WINTER_LEVEL } from '../src/levels/winter.ts';
import { capFitsRock } from '../src/scene/common/obstacles.ts';

function winterAt(quality: 'low' | 'high') {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const world = createWorld(scene, WINTER_LEVEL, qualitySettings(`?quality=${quality}`));
  return { engine, scene, world };
}

function signature(scene: Scene) {
  return scene.meshes
    .filter(mesh => mesh.metadata?.biomeId === 'winter' && mesh.metadata?.role === 'decoration')
    .map(mesh => [mesh.name, mesh.position.x, mesh.position.y, mesh.position.z, mesh.scaling.x, mesh.scaling.y, mesh.scaling.z]);
}

test('winter world builds snowy terrain, evergreen groves, and snow details only', () => {
  const { engine, scene, world } = winterAt('high');
  const tagged = scene.meshes.filter(mesh => mesh.metadata?.biomeId === 'winter');
  for (const bank of tagged.filter(mesh => mesh.metadata?.role === 'terrain')) {
    const positions = bank.getVerticesData('position')!;
    const profileCount = 13;
    const rows = positions.length / (profileCount * 3);
    const side = Math.sign(positions[0] - WINTER_LEVEL.course.center(positions[2]));
    for (let row = 0; row < rows; row++) for (let col = 0; col < profileCount - 1; col++) {
      const x0 = positions[(row * profileCount + col) * 3];
      const x1 = positions[(row * profileCount + col + 1) * 3];
      assert.ok(side * (x1 - x0) > 0, `${bank.name} profile does not fold at row ${row}, column ${col}`);
    }
    const normals = bank.getVerticesData('normal')!;
    const downward = Array.from({ length: normals.length / 3 }, (_, i) => normals[i * 3 + 1]).filter(y => y < -0.001).length;
    assert.equal(downward, 0, `${bank.name} has no downward-facing bank normals`);
  }
  assert.ok(tagged.some(mesh => mesh.metadata?.role === 'terrain' && /snow|winter/i.test(mesh.name)), 'snowy terrain is tagged');
  for (const family of ['winter fir', 'snow drift']) {
    assert.ok(tagged.some(mesh => mesh.name.includes(family) && mesh.metadata?.role === 'decoration'), `missing ${family}`);
  }
  assert.equal(tagged.some(mesh => /palm|liana|vine|jungle lily/i.test(mesh.name)), false, 'warm biome decor does not leak into winter');
  const drifts = tagged.filter(mesh => mesh.name === 'snow drift');
  assert.ok(drifts.length > 0, 'winter banks have snow drift decoration');
  for (const drift of drifts) {
    drift.computeWorldMatrix(true);
    const bounds = drift.getBoundingInfo().boundingBox;
    const side = Math.sign(drift.position.x - WINTER_LEVEL.course.center(drift.position.z));
    const edgeAt = (z: number) => WINTER_LEVEL.course.center(z) + side * WINTER_LEVEL.course.halfWidth(z);
    const samples = Math.ceil((bounds.maximumWorld.z - bounds.minimumWorld.z) / 0.25);
    const edges = Array.from({ length: samples + 1 }, (_, i) => edgeAt(bounds.minimumWorld.z + (bounds.maximumWorld.z - bounds.minimumWorld.z) * i / Math.max(1, samples)));
    if (side > 0) assert.ok(bounds.minimumWorld.x > Math.max(...edges), `${drift.name} at z=${drift.position.z} overlaps right-side water`);
    else assert.ok(bounds.maximumWorld.x < Math.min(...edges), `${drift.name} at z=${drift.position.z} overlaps left-side water`);
  }
  const caps = tagged.filter(mesh => mesh.name === 'snow cap');
  assert.equal(caps.length, WINTER_LEVEL.course.rocks.length, 'each collision rock has a snow cap');
  for (const cap of caps) {
    const rockIndex = cap.metadata!.rockIndex as number;
    const rock = WINTER_LEVEL.course.rocks[rockIndex];
    const base = tagged.find(mesh => mesh.metadata?.role === 'obstacle' && mesh.metadata?.rockIndex === rockIndex)!;
    cap.computeWorldMatrix(true); base.computeWorldMatrix(true);
    const capBounds = cap.getBoundingInfo().boundingBox, rockBounds = base.getBoundingInfo().boundingBox;
    assert.ok(capFitsRock(rock.radius, cap.position.x - rock.x, cap.position.z - rock.z, cap.scaling.x, cap.scaling.z), `snow cap footprint stays inside rock ${rockIndex}'s collision circle`);
    assert.ok(capBounds.maximumWorld.y > rockBounds.maximumWorld.y, `snow cap ${rockIndex} rises visibly above its rock`);
  }
  assert.equal(capFitsRock(1, 0, 0, 3, 3), false, 'cap bounds check rejects a footprint larger than its collision radius');
  assert.ok(world.casters.length > 0, 'winter builder returns shadow casters');
  world.update(2.5, 2.5, false);
  const gate = scene.meshes.find(mesh => mesh.metadata?.gate === true);
  assert.ok(gate && Number.isFinite(gate.rotation.y), 'shared gate animation receives finite elapsed time');
  scene.dispose(); engine.dispose();
});

test('winter decoration is deterministic for equal seeds and quality', () => {
  const first = winterAt('high');
  const second = winterAt('high');
  assert.deepEqual(signature(first.scene), signature(second.scene));
  first.scene.dispose(); first.engine.dispose(); second.scene.dispose(); second.engine.dispose();
});

test('low quality reduces winter decoration without mutating course geometry', () => {
  const originalCourse = JSON.stringify(WINTER_LEVEL.course.definition);
  const low = winterAt('low');
  const high = winterAt('high');
  const count = (scene: Scene) => scene.meshes.filter(mesh => mesh.metadata?.biomeId === 'winter' && mesh.metadata?.role === 'decoration').length;
  assert.ok(count(low.scene) < count(high.scene), `expected low ${count(low.scene)} < high ${count(high.scene)}`);
  assert.equal(JSON.stringify(WINTER_LEVEL.course.definition), originalCourse, 'quality does not mutate course data');
  low.scene.dispose(); low.engine.dispose(); high.scene.dispose(); high.engine.dispose();
});
