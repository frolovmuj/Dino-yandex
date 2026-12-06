import { driftPose, iceOutline } from '../../game/winter-hazards.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import { modelKit, type WinterModel } from './kit.ts';
export function createDriftIceModel(scene: Scene, variant = 0): WinterModel {
  const k = modelKit(scene, 'drift-ice');
  const body = k.node('floating-body');
  const outline = iceOutline(variant);
  const submerged = k.slab('submerged', outline, 0.45, k.deep, body, 1.05); submerged.position.y = -0.5;
  k.slab('ice-rim', outline, 0.38, k.ice, body);
  const snow = k.slab('snow-shelf', outline, 0.13, k.snow, body, 0.9); snow.position.y = 0.38; snow.scaling.set(0.83, 1, 0.83);
  k.line('surface-crack', [[-1.3,0.525,-0.4],[-0.4,0.525,0.1],[0.2,0.525,-0.1],[0.9,0.525,0.7]], 0.022, k.deep, body);
  k.line('crack-fork', [[-0.4,0.525,0.1],[-0.2,0.525,0.8]], 0.018, k.deep, body);
  k.cone('ice-chip', [1.4,0.3,-0.4], 0.23, 0.65, k.ice, body).rotation.z = -0.45;
  return { root: k.root, update(time) {
    const pose = driftPose(time, variant);
    body.position.set(pose.x, pose.y, pose.z);
    body.rotation.set(0, pose.angle, 0);
  }, dispose: k.dispose };
}
