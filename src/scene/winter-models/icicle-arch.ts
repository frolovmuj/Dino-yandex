import { ICICLE_LANES, iciclePose } from '../../game/winter-hazards.ts';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { createIcicleGeometry } from './icicle-geometry.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import { modelKit, type WinterModel } from './kit.ts';
export function createIcicleArchModel(scene: Scene): WinterModel {
  const k = modelKit(scene, 'icicle-arch');
  const frost = k.mat('icicle-frost', '#b6e4ef');
  frost.specularColor.set(0.65, 0.8, 0.85); frost.specularPower = 80;
  const highlight = k.mat('frozen-streak', '#e1f8ff');
  const icicle = (name: string, radius: number, length: number, variant: number, parent = k.root) => {
    const mesh = createIcicleGeometry(scene, name, radius, length, variant);
    mesh.parent = parent; mesh.material = frost; return mesh;
  };
  // Frozen drips stay attached to the arch while the large icicles break away.
  for (let i = 0; i < 15; i++) {
    const drip = icicle('icicle-arch-fringe', 0.07 + (i % 3) * 0.025, 0.22 + (i % 4) * 0.13, i);
    drip.position.set(-4.3 + i * 0.61, 4.52, -0.75 + (i % 2) * 0.09);
  }
  for (const side of [-1, 1]) {
    const p = k.slab('pillar', [[-0.9,-1], [0.8,-1.1], [1,0.6], [0.3,1], [-1,0.7]], 4.6);
    p.position.x = side * 4.1;
    k.cone('shoulder', [side * 4.4, 2, 0.4], 1, 4, k.deep);
  }
  const beam = k.slab('frozen-lintel', [[-5,-0.9],[4.8,-1],[5,0.5],[3.3,1],[-4.7,0.8]], 0.85);
  beam.position.y = 4.5;
  const cap = k.slab('snow', [[-5,-0.9],[4.8,-1],[5,0.5],[3.3,1],[-4.7,0.8]], 0.2, k.snow);
  cap.position.y = 5.35;
  const icicles = ICICLE_LANES.map((x, i) => {
    const n = k.node(`falling-${i}`); n.position.x = x;
    const radius = 0.38 + i * 0.025;
    icicle(`icicle-arch-main-${i}`, radius, 1.8, i, n);
    // Uneven frosted attachment and two shorter fused splinters move with the body.
    const collar = MeshBuilder.CreateIcoSphere('icicle-arch-frost-collar', { radius: 1, subdivisions: 1, flat: true }, scene);
    collar.parent = n; collar.scaling.set(radius * 1.18, 0.14, radius * 1.08);
    collar.position.y = -0.04; collar.material = k.snow; collar.receiveShadows = true;
    collar.metadata = { model: 'icicle-arch', role: 'preview', physical: false };
    for (const side of [-1, 1]) {
      const splinter = icicle('icicle-arch-fused-splinter', radius * 0.28, 0.58 + i * 0.06, i + side, n);
      splinter.position.set(side * radius * 0.7, -0.08, 0.03); splinter.rotation.z = side * 0.13;
    }
    k.line('icicle-fissure', [[-0.09, -0.19, -radius * 0.96], [0.015, -0.36, -radius * 0.87],
      [-0.04, -0.55, -radius * 0.7]], 0.009, k.deep, n);
    k.line('icicle-glint', [[radius * 0.35, -0.26, -radius * 0.88], [radius * 0.26, -0.53, -radius * 0.7],
      [radius * 0.13, -0.88, -radius * 0.45]], 0.012, highlight, n);
    const target = k.cylinder('warning-ring', [x, 0.03, 0], 0.66, 0.025, k.warning);
    const shards = Array.from({ length: 5 }, () => k.cone('shard', [x, 0, 0], 0.09, 0.4, k.ice));
    return { n, target, shards, x, i };
  });
  const update = (time: number) => icicles.forEach(({ n, target, shards, x, i }) => {
    const pose = iciclePose(time, i), { t } = pose;
    n.setEnabled(pose.visible); n.position.set(x + pose.shake, pose.y, 0);
    target.setEnabled(pose.warning); target.scaling.setAll(1 + Math.sin(t * 16) * 0.12);
    shards.forEach((s, j) => { const age = t - 3.35, a = j * Math.PI * 2 / 5;
      s.setEnabled(age >= 0 && age < 0.65); s.position.set(x + Math.cos(a) * age * 2, 0.15 + Math.max(0, age * 2 - age * age * 4), Math.sin(a) * age * 2); s.rotation.z = a + age * 5;
    });
  });
  update(0); return { root: k.root, update, dispose: k.dispose };
}
