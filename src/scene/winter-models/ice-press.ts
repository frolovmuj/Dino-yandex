import { PRESS_OUTLINE, pressOpening } from '../../game/winter-hazards.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import { modelKit, type WinterModel } from './kit.ts';
/** Preview only. Absolute time makes animation deterministic and seekable. */
export function createIcePressModel(scene: Scene): WinterModel {
  const k = modelKit(scene, 'ice-press');
  const jaws = [-1, 1].map(side => {
    const jaw = k.node(`jaw-${side}`); jaw.rotation.y = side < 0 ? Math.PI : 0;
    const outline = PRESS_OUTLINE;
    k.slab('glacier', outline, 2.4, k.ice, jaw);
    const cap = k.slab('snow-cap', outline, 0.22, k.snow, jaw, 0.78); cap.position.y = 2.4; cap.scaling.set(0.86, 1, 0.86);
    for (let i = 0; i < 3; i++) {
      const tooth = k.cone('tooth', [-1.7, 0.65, -1.15 + i * 1.1], 0.5, 1.4, k.ice, jaw); tooth.rotation.z = Math.PI / 2;
      k.cone('crest', [0.3 + i * 0.38, 2.5, -0.8 + i * 0.7], 0.35, 1.2, k.snow, jaw);
    }
    k.line('fracture', [[-0.8, 2.1, -1.71], [-0.3, 1.5, -1.79], [-0.6, 1.1, -1.78], [0.2, 0.4, -1.8]], 0.045, k.deep, jaw);
    return { jaw, side };
  });
  const update = (time: number) => {
    jaws.forEach(({ jaw, side }) => { jaw.position.x = side * pressOpening(time); });
  };
  update(0); return { root: k.root, update, dispose: k.dispose };
}
