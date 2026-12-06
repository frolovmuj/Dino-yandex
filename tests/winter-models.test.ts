import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createIcePressModel } from '../src/scene/winter-models/ice-press.ts';
import { createSawmillModel } from '../src/scene/winter-models/sawmill.ts';
import { createIcicleArchModel } from '../src/scene/winter-models/icicle-arch.ts';
import { createDriftIceModel } from '../src/scene/winter-models/drift-ice.ts';
for (const factory of [createIcePressModel, createSawmillModel, createIcicleArchModel, createDriftIceModel]) {
  test(`${factory.name}: deterministic animation, finite geometry, disposal`, () => {
    const engine = new NullEngine(); const scene = new Scene(engine);
    const model = factory(scene); assert.ok(scene.meshes.length >= 5);
    const snapshot = () => model.root.getDescendants().map(n => {
      const m = scene.getTransformNodeByUniqueId(n.uniqueId) ?? scene.getMeshByUniqueId(n.uniqueId)!;
      return [m.position.asArray(), m.rotation.asArray(), m.scaling.asArray(), m.isEnabled()];
    });
    model.update(2); const before = snapshot(); model.update(4); assert.notDeepEqual(snapshot(), before);
    model.update(2); assert.deepEqual(snapshot(), before);
    const count = scene.meshes.length;
    for (let t = 0; t < 12; t += 0.1) {
      model.update(t);
      for (const mesh of scene.meshes) {
        mesh.computeWorldMatrix(true);
        assert.ok(mesh.getWorldMatrix().asArray().every(Number.isFinite));
        assert.ok(mesh.getVerticesData('position')!.every(Number.isFinite));
      }
    }
    assert.equal(scene.meshes.length, count, 'animation does not allocate meshes');
    model.dispose(); assert.equal(scene.meshes.length, 0); assert.equal(scene.transformNodes.length, 0);
    scene.dispose(); engine.dispose();
  });
}
