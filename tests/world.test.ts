import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { createWorld } from '../src/scene/world.ts';
import { qualitySettings } from '../src/scene/look.ts';
import { DESERT_LEVEL } from '../src/levels/desert.ts';
import { createCourse } from '../src/game/course.ts';

test('world uses supplied course positions at every quality', () => {
  const obstaclePositions = new Map<string, string>();
  for (const qualityName of ['low', 'high']) {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const world = createWorld(scene, DESERT_LEVEL, qualitySettings(`?quality=${qualityName}`));
    const obstacles = scene.meshes.filter(mesh => mesh.metadata?.role === 'obstacle');
    const rocks = obstacles.filter(mesh => Number.isInteger(mesh.metadata?.rockIndex));
    assert.equal(rocks.length, DESERT_LEVEL.course.rocks.length);
    for (const [index, rock] of DESERT_LEVEL.course.rocks.entries()) {
      const mesh = rocks.find(candidate => candidate.metadata.rockIndex === index)!;
      assert.ok(Math.abs(mesh.position.x - rock.x) < 1e-6);
      assert.ok(Math.abs(mesh.position.z - rock.z) < 1e-6);
    }
    obstaclePositions.set(qualityName, JSON.stringify(rocks.map(mesh => [mesh.position.x, mesh.position.z])));
    const definition = DESERT_LEVEL.course.definition;
    assert.ok(scene.meshes.some(mesh => mesh.name === 'checkpoint ring' && Math.abs(mesh.position.z - definition.checkpointZ) < 1e-6));
    assert.ok(scene.meshes.some(mesh => mesh.name === 'finish checker' && Math.abs(mesh.position.z - definition.finishZ) < 1e-6));
    assert.ok(scene.meshes.some(mesh => mesh.name === 'coral beam'));
    assert.equal(scene.meshes.filter(mesh => mesh.name === 'blower housing').length, definition.blowers!.length);
    const riverPositions = scene.getMeshByName('river')!.getVerticesData('position')!;
    for (const gap of definition.chasms!) {
      const middle = (gap.startZ + gap.endZ) / 2;
      const xs: number[] = [];
      for (let i = 0; i < riverPositions.length; i += 3) {
        if (riverPositions[i + 2] === middle) xs.push(riverPositions[i]);
      }
      const lip = gap.side === -1 ? Math.min(...xs) : Math.max(...xs);
      assert.ok(Math.abs(lip - DESERT_LEVEL.course.waterEdge(gap.side, middle)) < 0.001);
    }
    world.update(2, 2, 0);
    const gates = scene.transformNodes.filter(node => node.metadata?.gate);
    assert.equal(gates.length, DESERT_LEVEL.course.gates.length);
    for (const [i, gate] of DESERT_LEVEL.course.gates.entries()) {
      assert.equal(gates[i].position.x, gate.x);
      assert.equal(gates[i].rotation.y, -gate.angleAt(2));
    }
    scene.dispose(); engine.dispose();
  }
  assert.equal(obstaclePositions.get('low'), obstaclePositions.get('high'));
});

test('world omits the barrier when the course gate is null', () => {
  const level = { ...DESERT_LEVEL, course: createCourse({ ...DESERT_LEVEL.course.definition, gate: null, additionalGates: [], encounters: [] }) };
  const engine = new NullEngine();
  const scene = new Scene(engine);
  createWorld(scene, level, qualitySettings('?quality=low'));
  assert.equal(scene.meshes.some(mesh => /coral|reef base|rotating coral/.test(mesh.name)), false);
  scene.dispose(); engine.dispose();
});
