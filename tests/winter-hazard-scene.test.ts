import assert from 'node:assert/strict';
import test from 'node:test';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { createWinterHazards } from '../src/scene/common/winter-hazards.ts';
import { WINTER_LEVEL } from '../src/levels/index.ts';
import { pressOpening, sawAngle, SAWMILL_Y, driftPose, iciclePose, WINTER_FRAME_SCALE } from '../src/game/winter-hazards.ts';

test('winter scene uses physics poses, authored phase, and deterministic re-entry after culling', () => {
  const engine = new NullEngine(), scene = new Scene(engine), casters: AbstractMesh[] = [];
  try {
    const course = WINTER_LEVEL.course, update = createWinterHazards(scene, course, casters);
    // Babylon stores world matrices in Float32; at z≈1000 allow sub-millimetre rounding.
    const close = (actual: number, expected: number) => assert.ok(Math.abs(actual-expected)<1e-4, `${actual} != ${expected}`);
    for (const hazard of course.definition.winterHazards!) for (const elapsed of [0,1.3,3.2,9]) {
      update(elapsed,hazard.z);
      const time = elapsed+(hazard.phase??0), center = course.center(hazard.z);
      if (hazard.kind==='ice-press') {
        const jaw = scene.getTransformNodeByName('ice-press-jaw-1')!;
        jaw.computeWorldMatrix(true); close(jaw.absolutePosition.x,center+pressOpening(time));
      }
      if (hazard.kind==='sawmill') {
        const rotor = scene.getTransformNodeByName('sawmill-rotor')!;
        close(rotor.rotation.x,sawAngle(time)); close(rotor.position.y,SAWMILL_Y);
      }
      if (hazard.kind==='icicle-arch') {
        const body = scene.getTransformNodeByName('icicle-arch-falling-0')!, pose=iciclePose(time,0);
        body.computeWorldMatrix(true); close(body.absolutePosition.x,center+(-2.7+pose.shake)*WINTER_FRAME_SCALE);
        close(body.absolutePosition.y,pose.y); assert.equal(body.isEnabled(),pose.visible);
      }
      if (hazard.kind==='drift-ice') {
        const body = scene.getTransformNodeByName('drift-ice-floating-body')!, pose=driftPose(time,0);
        body.computeWorldMatrix(true); close(body.absolutePosition.x,center+pose.x);
        close(body.absolutePosition.z,hazard.z-4+pose.z); close(body.rotation.y,pose.angle);
      }
      const mesh = scene.meshes.find(m=>m.metadata?.kind===hazard.kind && m.isEnabled())!;
      mesh.computeWorldMatrix(true); const before = Array.from(mesh.getWorldMatrix().asArray());
      update(20,0); assert.equal(mesh.isEnabled(),false);
      update(elapsed,hazard.z); mesh.computeWorldMatrix(true);
      assert.deepEqual(Array.from(mesh.getWorldMatrix().asArray()),before);
    }
    assert.ok(casters.length>0);
    assert.ok(casters.every(m=>!m.name.includes('warning-ring')));
  } finally { scene.dispose(); engine.dispose(); }
});
