import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { GameState } from '../game/simulation.ts';
import { createSkinnedDino } from './dino-skins.ts';
import type { SkinSelection } from '../game/economy.ts';
import { createFireEffects } from './fire-effects.ts';

export function createDinosaur(scene: Scene) {
  const raft = new TransformNode('raft', scene);
  const rider = new TransformNode('dinosaur', scene); rider.parent = raft;
  function mat(name: string, hex: string) {
    const m = new StandardMaterial(name, scene); m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.12, 0.13, 0.1); return m;
  }
  const dark = mat('deck nails', '#3c9153');
  const wood = mat('warm wood', '#e9ad67'), plankAlt = mat('light wood', '#f3c185');
  const rim = mat('cream float', '#fff1c6'), orange = mat('float stripe', '#ef8c52');
  function ball(name: string, position: number[], scale: number[], material: StandardMaterial, parent = rider) {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 1, segments: 12 }, scene);
    mesh.parent = parent; mesh.position.set(position[0], position[1], position[2]);
    mesh.scaling.set(scale[0], scale[1], scale[2]); mesh.material = material; return mesh;
  }
  const deck = MeshBuilder.CreateCylinder('round wooden deck', { diameter: 2.46, height: 0.16, tessellation: 48 }, scene);
  deck.parent = raft; deck.position.y = 0.22; deck.material = wood;
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.31, length = Math.sqrt(1.18 ** 2 - x ** 2) * 2;
    const plank = MeshBuilder.CreateBox('deck plank', { width: 0.285, height: 0.035, depth: length }, scene);
    plank.parent = raft; plank.position.set(x, 0.315, 0); plank.material = i % 2 ? wood : plankAlt;
    for (const side of [-1, 1]) ball('nail', [x, 0.337, side * (length / 2 - 0.13)], [0.035, 0.012, 0.035], dark, raft);
  }
  const tube = MeshBuilder.CreateTorus('life ring', { diameter: 2.45, thickness: 0.29, tessellation: 64 }, scene);
  tube.parent = raft; tube.position.y = 0.2; tube.material = rim;
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const strap = MeshBuilder.CreateBox('orange ring strap', { width: 0.19, height: 0.25, depth: 0.32 }, scene);
    strap.parent = raft; strap.position.set(Math.sin(angle) * 1.23, 0.2, Math.cos(angle) * 1.23);
    strap.rotation.y = angle; strap.material = orange;
  }
  let selectedSkin: SkinSelection = 'default';
  let model = createSkinnedDino(scene, selectedSkin);
  model.object.parent = rider; model.object.position.y = 0.34; model.object.scaling.setAll(0.52);
  const fire = createFireEffects(scene, model.mouth);
  const aim = new TransformNode('aim indicator', scene); aim.parent = raft;
  const aimMaterial = mat('aim lime', '#edffb1'); aimMaterial.emissiveColor = new Color3(0.15, 0.2, 0.07);
  const arrow = MeshBuilder.CreateCylinder('aim arrow', { diameterTop: 0, diameterBottom: 0.5, height: 0.58, tessellation: 3 }, scene);
  arrow.parent = aim; arrow.position.set(0, 0.16, 1.95); arrow.rotation.x = Math.PI / 2; arrow.material = aimMaterial;
  const wakeMat = mat('wake foam', '#b5f3e9'); wakeMat.alpha = 0.55;
  const wakes = Array.from({ length: 8 }, (_, i) => {
    const m = MeshBuilder.CreateTorus('wake ripple', { diameter: 1, thickness: 0.045, tessellation: 24 }, scene);
    m.material = wakeMat; return { mesh: m, phase: i / 8 };
  });
  let rotation = Math.PI, previousElapsed = 0;
  return {
    root: raft,
    rider,
    setSkin(id: SkinSelection) {
      if (selectedSkin === id) return false;
      fire.setMouth(rider);
      model.dispose();
      model = createSkinnedDino(scene, id);
      model.object.parent = rider; model.object.position.y = 0.34; model.object.scaling.setAll(0.52);
      fire.setMouth(model.mouth); fire.reset();
      selectedSkin = id;
      return true;
    },
    update(state: GameState, thrust: boolean, dt: number, time: number) {
      const { x, z, aimX, aimZ } = state;
      const speed = Math.hypot(state.vx, state.vz);
      if (state.elapsed < previousElapsed) fire.reset();
      previousElapsed = state.elapsed;
      const fall = state.fallTime ?? 0;
      raft.position.set(x, 0.05 + Math.sin(time * 2.2) * 0.035 - 14 * fall * fall, z);
      raft.rotation.x = fall * 1.8;
      raft.rotation.z = Math.sin(time * 2.9) * 0.018;
      const target = Math.atan2(aimX, aimZ), facing = target + Math.PI;
      const difference = Math.atan2(Math.sin(facing - rotation), Math.cos(facing - rotation));
      rotation = thrust ? facing : rotation + difference * Math.min(1, dt * 16);
      rider.rotation.y = rotation; aim.rotation.y = target;
      model.update(dt, thrust ? 1 : fire.mouthOpen());
      fire.update(state.fire, thrust, dt);
      for (const wake of wakes) {
        const age = (time * 0.6 + wake.phase) % 1;
        wake.mesh.position.set(x - aimX * age * (0.7 + speed * 0.15), 0.055, z - aimZ * age * (0.7 + speed * 0.15));
        wake.mesh.scaling.setAll(1.8 + age * 2.5);
        wake.mesh.visibility = state.fallTime === null ? (1 - age) * (0.2 + speed / 20) : 0;
      }
    },
  };
}
