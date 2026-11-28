import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export function createDinosaur(scene: Scene) {
  const raft = new TransformNode('raft', scene);
  const rider = new TransformNode('dinosaur', scene); rider.parent = raft;
  function mat(name: string, hex: string) {
    const m = new StandardMaterial(name, scene); m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.12, 0.13, 0.1); return m;
  }
  const green = mat('dino fern', '#79c84b'), light = mat('dino belly', '#d5e995');
  const dark = mat('dino plates', '#3c9153'), white = mat('eye whites', '#fff9e8');
  const black = mat('pupils', '#263b34'), coral = mat('cheeks', '#f89e78');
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
  // The character is assembled in local space, looking along +Z.
  ball('round dinosaur body', [0, 0.94, -0.06], [0.92, 1.22, 0.88], green);
  ball('cream belly', [0, 0.91, 0.3], [0.67, 0.88, 0.26], light);
  ball('big head', [0, 1.74, 0.22], [1.12, 0.98, 1.04], green);
  ball('rounded muzzle', [0, 1.56, 0.71], [1.02, 0.49, 0.69], green);
  ball('lower jaw', [0, 1.4, 0.7], [0.86, 0.17, 0.58], light);
  for (const side of [-1, 1]) {
    ball('big expressive eye', [side * 0.41, 1.93, 0.55], [0.29, 0.34, 0.17], white);
    ball('pupil', [side * 0.415, 1.93, 0.63], [0.13, 0.2, 0.08], black);
    ball('eye sparkle', [side * 0.415 - 0.026, 1.99, 0.669], [0.045, 0.055, 0.018], white);
    ball('nostril', [side * 0.25, 1.69, 0.985], [0.075, 0.055, 0.032], dark);
    ball('rosy cheek', [side * 0.46, 1.55, 0.71], [0.15, 0.12, 0.07], coral);
    ball('small arm', [side * 0.49, 1.03, 0.3], [0.25, 0.46, 0.28], green).rotation.z = side * 0.5;
    ball('big foot', [side * 0.33, 0.43, 0.26], [0.4, 0.22, 0.59], green);
    for (let toe = -1; toe <= 1; toe++) ball('little claw', [side * 0.33 + toe * 0.09, 0.43, 0.52], [0.065, 0.065, 0.12], light);
  }
  const tail = ball('tail', [0, 0.61, -0.75], [0.43, 0.43, 1.25], green);
  tail.rotation.x = -0.25;
  for (let i = 0; i < 5; i++) {
    const plate = MeshBuilder.CreateCylinder('back spike', { diameterTop: 0, diameterBottom: 0.27 - i * 0.025, height: 0.29 - i * 0.025, tessellation: 3 }, scene);
    plate.parent = rider; plate.position.set(0, 1.47 - i * 0.175, -0.38 - i * 0.17);
    plate.rotation.x = -0.55; plate.material = dark;
  }
  const aim = new TransformNode('aim indicator', scene); aim.parent = raft;
  const aimMaterial = mat('aim lime', '#edffb1'); aimMaterial.emissiveColor = new Color3(0.15, 0.2, 0.07);
  const arrow = MeshBuilder.CreateCylinder('aim arrow', { diameterTop: 0, diameterBottom: 0.5, height: 0.58, tessellation: 3 }, scene);
  arrow.parent = aim; arrow.position.set(0, 0.16, 1.95); arrow.rotation.x = Math.PI / 2; arrow.material = aimMaterial;
  const wakeMat = mat('wake foam', '#b5f3e9'); wakeMat.alpha = 0.55;
  const wakes = Array.from({ length: 8 }, (_, i) => {
    const m = MeshBuilder.CreateTorus('wake ripple', { diameter: 1, thickness: 0.045, tessellation: 24 }, scene);
    m.material = wakeMat; return { mesh: m, phase: i / 8 };
  });
  const puffMat = mat('soft mint exhaust', '#e5f2c0'); puffMat.alpha = 0.62;
  const puffs = Array.from({ length: 9 }, () => {
    const m = MeshBuilder.CreateSphere('thrust puff', { diameter: 0.4, segments: 6 }, scene);
    m.material = puffMat; m.isVisible = false;
    return { mesh: m, age: 2, vx: 0, vz: 0 };
  });
  let puffTimer = 0, puffIndex = 0, rotation = 0;
  return {
    root: raft,
    update(x: number, z: number, aimX: number, aimZ: number, speed: number, thrust: boolean, dt: number, time: number) {
      raft.position.set(x, 0.05 + Math.sin(time * 2.2) * 0.035, z);
      raft.rotation.z = Math.sin(time * 2.9) * 0.018;
      const target = Math.atan2(aimX, aimZ);
      const difference = Math.atan2(Math.sin(target - rotation), Math.cos(target - rotation));
      rotation += difference * Math.min(1, dt * 16); rider.rotation.y = rotation; aim.rotation.y = target;
      rider.scaling.y = 1 + (thrust ? Math.sin(time * 22) * 0.018 : Math.sin(time * 2) * 0.012);
      tail.rotation.y = Math.sin(time * 3) * 0.12;
      for (const wake of wakes) {
        const age = (time * 0.6 + wake.phase) % 1;
        wake.mesh.position.set(x - aimX * age * (0.7 + speed * 0.15), 0.055, z - aimZ * age * (0.7 + speed * 0.15));
        wake.mesh.scaling.setAll(1.8 + age * 2.5); wake.mesh.visibility = (1 - age) * (0.2 + speed / 20);
      }
      puffTimer += dt;
      if (thrust && puffTimer > 0.08) {
        puffTimer = 0; const puff = puffs[puffIndex++ % puffs.length];
        puff.age = 0; puff.vx = -aimX * 3; puff.vz = -aimZ * 3;
        puff.mesh.position.set(x - aimX * 1.25, 0.66, z - aimZ * 1.25); puff.mesh.isVisible = true;
      }
      for (const puff of puffs) {
        puff.age += dt;
        if (puff.age > 0.7) { puff.mesh.isVisible = false; continue; }
        puff.mesh.position.addInPlace(new Vector3(puff.vx * dt, dt * 0.4, puff.vz * dt));
        puff.mesh.scaling.setAll(0.8 + puff.age * 2.5); puff.mesh.visibility = 1 - puff.age / 0.7;
      }
    },
  };
}
