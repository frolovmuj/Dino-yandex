import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { createCourseVisibility } from '../src/scene/course-visibility.ts';

function fixture() {
  const engine = new NullEngine(), scene = new Scene(engine);
  const box = (z: number, depth = 2) => {
    const mesh = MeshBuilder.CreateBox(`box ${z}`, { depth }, scene); mesh.position.z = z; return mesh;
  };
  return { scene, box, dispose() { scene.dispose(); engine.dispose(); } };
}

test('visibility excludes distant world meshes but retains moving effects and long terrain', () => {
  const { box, dispose } = fixture();
  try {
    const near = box(10), far = box(900), terrain = box(500, 1400), effect = box(0);
    const view = createCourseVisibility([near, far, terrain], [near, far, terrain, effect], [effect]);
    view.update(4);
    assert.ok(view.candidates.data.includes(near));
    assert.ok(view.candidates.data.includes(terrain));
    assert.ok(view.candidates.data.includes(effect));
    assert.ok(!view.candidates.data.includes(far));
    assert.ok(!view.casters.includes(far));
    assert.ok(view.casters.includes(effect));
    assert.equal(view.candidates.length, view.candidates.data.length);
    assert.equal(new Set(view.candidates.data).size, view.candidates.length, 'overlapping chunks have no duplicate meshes');
    assert.equal(new Set(view.casters).size, view.casters.length);
    assert.ok(view.casters.every(mesh => view.candidates.data.includes(mesh)), 'all shadow casters get their world matrices evaluated');
  } finally { dispose(); }
});

test('visibility handles forward/backward jumps and keeps the same arrays between chunks', () => {
  const { box, dispose } = fixture();
  try {
    const first = box(10), last = box(1000), moving = box(0);
    const view = createCourseVisibility([first, last], [first, last], [moving]);
    const candidates = view.candidates.data, casters = view.casters;
    for (const z of [4, 1000, 4, 1000]) {
      moving.position.z = z;
      view.update(z);
      assert.equal(candidates.includes(first), z === 4);
      assert.equal(candidates.includes(last), z === 1000);
      assert.ok(candidates.includes(moving));
      assert.equal(view.candidates.data, candidates);
      assert.equal(view.casters, casters);
      const snapshot = [...candidates];
      view.update(z + 1);
      assert.deepEqual(candidates, snapshot);
    }
  } finally { dispose(); }
});

test('distant instance sources precede nearby instances in the scene and shadow lists', () => {
  const { box, dispose } = fixture();
  try {
    const source = box(900), instance = source.createInstance('near instance'); instance.position.z = 5;
    const view = createCourseVisibility([source, instance], [source, instance], []);
    view.update(4);
    for (const meshes of [view.candidates.data, view.casters]) {
      assert.ok(meshes.includes(instance));
      assert.ok(meshes.indexOf(source) < meshes.indexOf(instance));
    }
  } finally { dispose(); }
});

test('animation margin includes meshes on chunk boundaries before they become visible', () => {
  const { box, dispose } = fixture();
  try {
    const edge = box(32 * 6 + 8);
    const view = createCourseVisibility([edge], [edge], []);
    view.update(0);
    assert.ok(view.candidates.data.includes(edge), 'conservative bounds include animated meshes beyond the last candidate chunk');
  } finally { dispose(); }
});
