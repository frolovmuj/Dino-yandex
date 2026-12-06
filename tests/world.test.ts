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
    const rocks = scene.transformNodes.filter(node => node.name === 'spiky-rock' && Number.isInteger(node.metadata?.rockIndex));
    assert.equal(rocks.length, DESERT_LEVEL.course.rocks.length);
    for (const [index, rock] of DESERT_LEVEL.course.rocks.entries()) {
      const mesh = rocks.find(candidate => candidate.metadata.rockIndex === index)!;
      assert.ok(Math.abs(mesh.position.x - rock.x) < 1e-6);
      assert.ok(Math.abs(mesh.position.z - rock.z) < 1e-6);
      const modelMeshes = mesh.getChildMeshes(false).filter(child => child.metadata?.physical);
      assert.ok(modelMeshes.length > 0, `rock ${index} has tagged physical meshes`);
      mesh.computeWorldMatrix(true);
      for (const part of modelMeshes) {
        part.computeWorldMatrix(true);
        const bounds = part.getBoundingInfo().boundingBox;
        let maxRadius = 0;
        for (const x of [bounds.minimumWorld.x, bounds.maximumWorld.x]) for (const z of [bounds.minimumWorld.z, bounds.maximumWorld.z]) {
          maxRadius = Math.max(maxRadius, Math.hypot(x - rock.x, z - rock.z));
        }
        assert.ok(maxRadius <= rock.radius + 0.001, `${part.name} fits rock ${index} collision radius`);
      }
    }
    if (qualityName === 'low') {
      const rock = DESERT_LEVEL.course.rocks[0];
      const root = rocks.find(candidate => candidate.metadata!.rockIndex === 0)!;
      const modelMeshes = root.getChildMeshes(false).filter(child => child.metadata?.physical);
      for (let frame = 0; frame < 120; frame++) {
        const time = frame / 30;
        world.update(time, time, 0, rock.z, 1 / 30);
        for (const part of modelMeshes) {
          part.computeWorldMatrix(true);
          const bounds = part.getBoundingInfo().boundingBox;
          let maxRadius = 0;
          for (const x of [bounds.minimumWorld.x, bounds.maximumWorld.x]) for (const z of [bounds.minimumWorld.z, bounds.maximumWorld.z]) {
            maxRadius = Math.max(maxRadius, Math.hypot(x - rock.x, z - rock.z));
          }
          assert.ok(maxRadius <= rock.radius + 0.001, `animated ${part.name} remains inside collision radius`);
        }
      }
      const frozen = modelMeshes.map(mesh => [mesh.position.x, mesh.position.y, mesh.position.z, mesh.scaling.x, mesh.scaling.y, mesh.scaling.z, mesh.rotation.x, mesh.rotation.y, mesh.rotation.z]);
      world.update(4, 4, 0, rock.z, 0);
      assert.deepEqual(modelMeshes.map(mesh => [mesh.position.x, mesh.position.y, mesh.position.z, mesh.scaling.x, mesh.scaling.y, mesh.scaling.z, mesh.rotation.x, mesh.rotation.y, mesh.rotation.z]), frozen, 'zero animation dt freezes the rock model');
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
    const shuttles = scene.transformNodes.filter(node => node.metadata?.shuttle);
    assert.equal(shuttles.length, DESERT_LEVEL.course.shuttles.length);
    for (const [i, shuttle] of DESERT_LEVEL.course.shuttles.entries()) {
      const node = shuttles.find(candidate => candidate.metadata.shuttleIndex === i)!;
      assert.ok(Math.abs(node.position.x - shuttle.xAt(2)) < 1e-6, `shuttle ${i} follows the crab path`);
    }
    const pendulums = scene.transformNodes.filter(node => node.metadata?.pendulum);
    assert.equal(pendulums.length, DESERT_LEVEL.course.pendulums.length);
    for (const [i, pendulum] of DESERT_LEVEL.course.pendulums.entries()) {
      const node = pendulums.find(candidate => candidate.metadata.pendulumIndex === i)!;
      const swing = node.getChildTransformNodes(false).find(child => child.name === 'pendulum-swing')!;
      assert.ok(Math.abs(swing.rotation.y - -pendulum.angleAt(2)) < 1e-6, `pendulum ${i} swings with its hit test`);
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
