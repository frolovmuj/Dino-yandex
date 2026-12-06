// Angry Canyon Crab: the "shuttle" hazard that scuttles sideways across the river. Same style as dino-model.ts.
// Terracotta shell reads clearly against the blue water. Faces +Z (toward the oncoming raft) and walks along its own X axis,
// so just move object.position.x. Feet stand on y = 0 (the water surface). hitRadius ~1.2 covers shell + claw palms.
// Mesh names start with "crab-" so view.ts can pick them as shadow casters (skip "crab-shadow").
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

const materialsByScene = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function createCrabModel(scene: Scene) {
  const material = (name: string, hex: number, gloss = 0.45) => {
    let cache = materialsByScene.get(scene);
    if (!cache) { cache = new Map(); materialsByScene.set(scene, cache); }
    let m = cache.get(name);
    if (!m) {
      m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
      m.specularColor.setAll((1 - gloss) * 0.25); cache.set(name, m);
    }
    return m;
  };
  const shell = material('crab shell', 0xe8643a), shellDark = material('crab shell dark', 0xc94c2c, 0.35), clawMat = material('crab claw', 0xff7a45, 0.5);
  const cream = material('crab cream', 0xfff1d0, 0.6), white = material('crab eye', 0xffffff, 0.25), black = material('crab pupil', 0x1a1a1a, 0.2);
  const brow = material('crab brow', 0x5a2418, 0.3), mouthMat = material('crab mouth', 0x2a1620, 0.2);
  const object = new TransformNode('crab', scene);
  const body = new TransformNode('crab-body-animation', scene); body.parent = object;
  type V3 = [number, number, number];
  const tag = <T extends import('@babylonjs/core/Meshes/abstractMesh.js').AbstractMesh>(mesh: T): T => {
    mesh.isPickable = false; return mesh;
  };
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 18 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return tag(mesh);
  };
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 12 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return tag(mesh);
  };

  // shell, ridge, bumps, back spikes
  ball('crab-shell', shell, [0, 0.8, 0], [0.85, 0.55, 0.75]);
  ball('crab-ridge', shellDark, [0, 1.28, -0.08], [0.55, 0.14, 0.4]);
  for (const p of [[-0.43, 1.22, -0.2], [0.43, 1.22, -0.2], [0, 1.33, -0.45], [-0.2, 1.3, 0.05], [0.2, 1.3, 0.05]] as V3[]) ball('crab-bump', cream, p, [0.08, 0.08, 0.08]);
  for (const x of [-0.4, 0, 0.4]) cone('crab-spike', cream, [x, 1.4, -0.3], [0.09, 0.25, 0.09]).rotation.x = -0.3;

  // eyes on stalks: big, mismatched, with angry brows
  const eyes = ([-1, 1] as const).map(x => {
    const stalk = MeshBuilder.CreateCylinder('crab-stalk', { diameter: 0.13, height: 0.45, tessellation: 8 }, scene);
    stalk.parent = body; stalk.position.set(x * 0.34, 1.32, 0.42); stalk.material = shellDark; tag(stalk);
    const r = x < 0 ? 0.28 : 0.22;
    const g = new TransformNode('crab-eye-pivot', scene); g.parent = body; g.position.set(x * 0.36, 1.68, 0.46);
    ball('crab-eye', white, [0, 0, 0], [r, r, r], g);
    const pupil = ball('crab-pupil', black, [-x * 0.03, -0.02, r * 0.78], [r * 0.46, r * 0.46, r * 0.32], g);
    ball('crab-eye-highlight', white, [0.04, 0.05, r * 0.95], [r * 0.12, r * 0.12, r * 0.1], g);
    ball('crab-brow', brow, [0, r * 1.05, 0.1], [r * 1.15, 0.07, 0.1], g).rotation.z = x * 0.45;
    return { g, pupil, base: -x * 0.03, r };
  });
  ball('crab-mouth', mouthMat, [0, 0.68, 0.7], [0.34, 0.1, 0.09]);
  for (const x of [-0.16, 0, 0.16]) cone('crab-tooth', cream, [x, 0.75, 0.76], [0.05, 0.09, 0.04]).rotation.x = Math.PI;

  // six legs (tripod gait) with cream feet
  const legs: { g: TransformNode; s: number; phase: number }[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const g = new TransformNode('crab-leg-pivot', scene); g.parent = body; g.position.set(s * 0.8, 0.62, [0.4, 0, -0.4][k]);
    ball('crab-leg-upper', shellDark, [s * 0.27, 0.05, 0], [0.3, 0.085, 0.085], g).rotation.z = s * 0.3;
    ball('crab-leg-lower', shellDark, [s * 0.5, -0.18, 0], [0.085, 0.36, 0.085], g);
    ball('crab-foot', cream, [s * 0.52, -0.52, 0], [0.07, 0.07, 0.07], g);
    legs.push({ g, s, phase: ((k + (s > 0 ? 1 : 0)) % 2) * Math.PI });
  }

  // claws: palm + two pincers that clack
  const claws = [-1, 1].map(s => {
    const arm = new TransformNode('crab-arm', scene); arm.parent = body; arm.position.set(s * 0.78, 0.9, 0.5);
    ball('crab-forearm', shellDark, [s * 0.2, 0, 0.1], [0.3, 0.13, 0.13], arm);
    const g = new TransformNode('crab-claw-pivot', scene); g.parent = body; g.position.set(s * 0.85, 0.95, 0.8); g.rotation.y = -s * 0.2;
    ball('crab-palm', clawMat, [0, 0, 0], [0.38, 0.3, 0.34], g);
    const pincer = (sign: number) => {
      const p = new TransformNode('crab-pincer-pivot', scene); p.parent = g; p.position.set(0, sign * 0.09, 0.15);
      cone('crab-pincer', clawMat, [0, 0, 0.21], [0.12, 0.42, 0.09], p).rotation.x = Math.PI / 2;
      ball('crab-pincer-tip', cream, [0, 0, 0.43], [0.05, 0.05, 0.05], p);
      return p;
    };
    return { g, up: pincer(1), down: pincer(-1), s };
  });

  const shadowMaterial = material('crab contact shadow', 0x243b2b);
  shadowMaterial.alpha = 0.14; shadowMaterial.disableLighting = true; shadowMaterial.backFaceCulling = false;
  const shadow = MeshBuilder.CreateDisc('crab-shadow', { radius: 1.3, tessellation: 28 }, scene);
  shadow.parent = object; shadow.position.y = 0.015; shadow.rotation.x = Math.PI / 2; shadow.scaling.y = 0.85; shadow.material = shadowMaterial;
  shadow.isPickable = false;

  let t = 0, gait = 0, nextBlink = 1.2, blink = 0, lookX = 0, taunt = 0;
  return {
    object, hitRadius: 1.2,
    setLook(x: number) { lookX = Math.max(-1, Math.min(1, x)); }, // -1 .. 1 in the crab's own frame; eyes follow the raft
    hit() { taunt = 1; },                                          // call when it catches the raft: claws up, little victory hop
    // speed: signed sideways speed (units/s, + = toward +X); drives leg scuttle and leaning
    update(dt: number, speed = 0) {
      dt = Math.min(dt, 0.05); t += dt; gait += dt * (3 + Math.abs(speed) * 2.2);
      const k = Math.min(1, taunt * 4); taunt = Math.max(0, taunt - dt);
      body.position.y = Math.abs(Math.sin(gait * 1.0)) * 0.03 + Math.abs(Math.sin(t * 14)) * 0.12 * k;
      body.rotation.z = -Math.max(-0.12, Math.min(0.12, speed * 0.025));
      for (const l of legs) { const ph = gait + l.phase; l.g.rotation.z = l.s * Math.sin(ph) * 0.18; l.g.rotation.y = Math.sin(ph + Math.PI / 2) * 0.12; }
      for (const c of claws) {
        const c3 = 0.5 + 0.5 * Math.sin(t * 6 + c.s * 0.8), open = 0.15 + 0.3 * c3 * c3 * c3;
        c.up.rotation.x = -open; c.down.rotation.x = open; c.g.rotation.x = -0.9 * k;
      }
      eyes.forEach((e, i) => { e.g.rotation.z = Math.sin(t * 2.4 + i) * 0.06; e.pupil.position.x = e.base + lookX * e.r * 0.4; });
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.12; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(e => { e.g.scaling.y = blink > 0 ? 0.1 : 1; });
    },
  };
}
