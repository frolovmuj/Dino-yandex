import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createWorld } from '../src/scene/world.ts';
import { qualitySettings } from '../src/scene/look.ts';
import { WINTER_LEVEL } from '../src/levels/winter.ts';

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
  assert.equal(scene.meshes.some(mesh => /winter villager/.test(mesh.name)), false, 'removed bank villagers do not spawn');
  assert.equal(scene.transformNodes.some(node => /winter villager/.test(node.name)), false, 'villager rigs are removed');
  assert.equal(scene.materials.some(material => /winter coat|winter character|winter scarf|winter dark timber/.test(material.name)), false, 'villager-only materials are removed');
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
  assert.equal(tagged.some(mesh => mesh.metadata?.role === 'decoration' && /broadleaf|liana|jungle lily/i.test(mesh.name)), false, 'warm biome decor does not leak into winter');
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
  const rocks = scene.transformNodes.filter(node => node.name === 'spiky-rock' && Number.isInteger(node.metadata?.rockIndex));
  assert.equal(rocks.length, WINTER_LEVEL.course.rocks.length, 'each collision rock uses the imported spiky model');
  for (const [index, rock] of WINTER_LEVEL.course.rocks.entries()) {
    const root = rocks.find(node => node.metadata!.rockIndex === index)!;
    for (const mesh of root.getChildMeshes(false).filter(child => child.metadata?.physical)) {
      mesh.computeWorldMatrix(true);
      const bounds = mesh.getBoundingInfo().boundingBox;
      let maxRadius = 0;
      for (const x of [bounds.minimumWorld.x, bounds.maximumWorld.x]) for (const z of [bounds.minimumWorld.z, bounds.maximumWorld.z]) {
        maxRadius = Math.max(maxRadius, Math.hypot(x - rock.x, z - rock.z));
      }
      assert.ok(maxRadius <= rock.radius + 0.001, `${mesh.name} stays within rock ${index}'s collision radius`);
    }
  }
  const houses = scene.transformNodes.filter(node => node.name === 'house');
  assert.ok(houses.length >= 5, 'winter shoreline village uses imported houses');
  assert.ok(houses.every(house => house.getChildMeshes(false).some(mesh => mesh.name === 'house-window-glass')));
  assert.ok(houses.every(house => house.getChildMeshes(false).some(mesh => mesh.name === 'house-smoke')));
  assert.ok(houses.every(house => house.getChildMeshes(false).some(mesh => mesh.name === 'house-bulb')));
  assert.ok(world.casters.length > 0, 'winter builder returns shadow casters');
  const santas = scene.transformNodes.filter(node => node.name === 'santa');
  assert.equal(santas.length, 1, 'one Santa remains beside a cottage');
  const santa = santas[0];
  assert.equal(santa.parent, null, 'Santa is not attached to a moving procession');
  assert.ok(Math.hypot(santa.position.x - houses[0].position.x, santa.position.z - houses[0].position.z) < 6);
  assert.equal(scene.meshes.some(mesh => /sleigh|reindeer/.test(mesh.name)), false);
  assert.equal(scene.transformNodes.some(node => /sleigh|reindeer/.test(node.name)), false);
  assert.equal(scene.materials.some(material => /sleigh|reindeer/.test(material.name)), false);
  const santaPosition = santa.position.clone();
  const santaPose = santa.getDescendants().map(node => {
    const mesh = scene.getMeshByUniqueId(node.uniqueId) ?? scene.getTransformNodeByUniqueId(node.uniqueId)!;
    return [mesh.position.asArray(), mesh.rotation.asArray()];
  });
  for (const z of [4, 600, 1100, 4]) world.update(0, 0, 0, z, 0.05);
  assert.deepEqual(santa.position, santaPosition, 'Santa stays at the cottage throughout the route');
  assert.ok(santa.isEnabled());
  assert.deepEqual(santa.getDescendants().map(node => {
    const mesh = scene.getMeshByUniqueId(node.uniqueId) ?? scene.getTransformNodeByUniqueId(node.uniqueId)!;
    return [mesh.position.asArray(), mesh.rotation.asArray()];
  }), santaPose, 'Santa remains in a standing pose');

  const smoke = houses[0].getChildMeshes(false).find(mesh => mesh.name === 'house-smoke')!;
  const smokeY = smoke.position.y;
  world.update(2.5, 2.5, 0, WINTER_LEVEL.course.definition.startZ, 0.05);
  const animatedSmokeY = smoke.position.y;
  world.update(3, 3, 0, WINTER_LEVEL.course.definition.startZ, 0.05);
  assert.notEqual(smoke.position.y, animatedSmokeY);
  assert.notEqual(animatedSmokeY, smokeY);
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
