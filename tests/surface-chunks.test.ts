import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { partitionSurface } from '../src/scene/common/surface-chunks.ts';
import { createSpikyRockModel } from '../src/scene/spiky-rock-model.ts';

const triangles = (indices: ArrayLike<number>) => Array.from({ length: indices.length / 3 }, (_, i) =>
  `${indices[i * 3]},${indices[i * 3 + 1]},${indices[i * 3 + 2]}`).sort();

test('surface chunks preserve all oriented triangles and vertex attributes, including negative Z', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const mesh = new Mesh('river', scene), positions: number[] = [], indices: number[] = [];
    for (let row = 0; row <= 100; row++) {
      positions.push(-10, 0, row * 2 - 20, 10, 0, row * 2 - 20);
      if (row) { const i = row * 2; indices.push(i - 2, i, i - 1, i - 1, i, i + 1); }
    }
    const data = new VertexData(); data.positions = positions; data.indices = indices;
    data.normals = positions.map((_, i) => i % 3 === 1 ? 1 : 0); data.applyToMesh(mesh);
    mesh.setVerticesData('edge', positions.filter((_, i) => i % 3 === 0), false, 1);
    const originalPositions = Array.from(mesh.getVerticesData('position')!);
    const originalNormals = Array.from(mesh.getVerticesData('normal')!);
    const originalEdges = Array.from(mesh.getVerticesData('edge')!);
    partitionSurface(mesh);
    assert.deepEqual(triangles(mesh.getIndices()!), triangles(indices));
    assert.deepEqual(Array.from(mesh.getVerticesData('position')!), originalPositions);
    assert.deepEqual(Array.from(mesh.getVerticesData('normal')!), originalNormals);
    assert.deepEqual(Array.from(mesh.getVerticesData('edge')!), originalEdges);
    assert.equal(mesh.name, 'river');
    assert.ok(mesh.subMeshes!.length > 5);
    assert.equal(mesh.subMeshes!.reduce((sum, sub) => sum + sub.indexCount, 0), indices.length);
    let next = 0;
    for (const sub of mesh.subMeshes!) {
      assert.equal(sub.indexStart, next); next += sub.indexCount;
      const box = sub.getBoundingInfo().boundingBox;
      assert.ok(box.maximum.z - box.minimum.z <= 32, 'each submesh has tight local bounds');
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('rock details share GPU shapes while keeping separate transforms, names and animation', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const first = createSpikyRockModel(scene, { spikes: 10 });
    const second = createSpikyRockModel(scene, { spikes: 10 });
    const third = createSpikyRockModel(scene, { spikes: 10 });
    assert.equal(scene.geometries.length, 12, 'nine opaque GPU shapes plus three contact-shadow discs');
    const parts = [first, second, third].map(model => model.object.getChildMeshes());
    assert.deepEqual(parts[0].map(mesh => mesh.name), parts[1].map(mesh => mesh.name));
    assert.ok(parts[1].filter(mesh => mesh.name !== 'spiky-shadow').every(mesh => mesh.isAnInstance));
    first.setLook(1); first.update(0.05);
    const firstPupil = parts[0].find(mesh => mesh.name === 'spiky-pupil')!;
    const secondPupil = parts[1].find(mesh => mesh.name === 'spiky-pupil')!;
    assert.notEqual(firstPupil.position.x, secondPupil.position.x, 'eyes keep independent local transforms');
    assert.ok(parts.every(meshes => meshes.every(mesh => mesh.parent && mesh.isPickable === false)));
  } finally { scene.dispose(); engine.dispose(); }
});
