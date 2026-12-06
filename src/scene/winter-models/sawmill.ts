import { sawAngle, SAWMILL_Y } from '../../game/winter-hazards.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import { modelKit, type WinterModel } from './kit.ts';
export function createSawmillModel(scene: Scene): WinterModel {
  const k = modelKit(scene, 'sawmill');
  for (const side of [-1, 1]) {
    for (const z of [-1.4, 1.4]) {
      k.box('foot', [side * 4.1, 0.12, z], [1.35, 0.4, 1.15], k.wood);
      k.box('post', [side * 4.1, 2.35, z], [0.48, 4.5, 0.48], k.wood);
      k.box('iron-collar', [side * 4.1, 1, z], [0.53, 0.28, 0.53], k.iron);
      k.box('iron-collar', [side * 4.1, 3.8, z], [0.53, 0.28, 0.53], k.iron);
      const brace = k.box('brace', [side * 3.5, 3.7, z], [0.24, 1.7, 0.24], k.cut); brace.rotation.z = -side * 0.7;
    }
    k.box('bearing-beam', [side * 4.1, SAWMILL_Y, 0], [0.65, 0.55, 3.6], k.cut);
    const bearing = k.cylinder('bearing', [side * 3.85, SAWMILL_Y, 0], 0.55, 0.35); bearing.rotation.z = Math.PI / 2;
  }
  for (const z of [-1.4, 1.4]) {
    k.box('lintel', [0, 4.6, z], [9.4, 0.48, 0.65], k.wood);
    k.box('lintel-snow', [0, 4.88, z], [9.5, 0.16, 0.72], k.snow);
  }
  const spin = k.node('rotor'); spin.position.y = SAWMILL_Y;
  k.cylinder('shaft', [0, 0, 0], 0.21, 8.6, k.iron, spin).rotation.z = Math.PI / 2;
  k.cylinder('drum', [0, 0, 0], 0.85, 6.7, k.wood, spin).rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const blade = k.node(`blade-${i}`, spin); blade.rotation.x = i * Math.PI / 2;
    for (const x of [-2.7, 0, 2.7]) k.box('spoke', [x, 1.45, 0], [0.22, 1.7, 0.25], k.iron, blade);
    k.box('paddle', [0, 2.16, 0], [6.8, 0.9, 0.23], k.cut, blade);
    k.box('paddle-edge', [0, 2.61, 0], [6.9, 0.12, 0.3], k.iron, blade);
    for (const x of [-2.8, 0, 2.8]) k.box('rivet', [x, 2.18, -0.14], [0.13, 0.13, 0.08], k.warning, blade);
  }
  // Two hanging link chains anchor the bearing beams to the upper frame.
  for (const x of [-3.6, 3.6]) for (let i = 0; i < 7; i++) {
    const r = k.node('chain-link'); r.position.set(x, 3.05 + i * 0.2, -0.55); r.rotation.y = i % 2 * Math.PI / 2;
    k.line('link', [[-0.07, 0, 0], [-0.07, 0.18, 0], [0.07, 0.18, 0], [0.07, 0, 0], [-0.07, 0, 0]], 0.025, k.iron, r);
  }
  return { root: k.root, update(time) { spin.rotation.x = sawAngle(time); }, dispose: k.dispose };
}
