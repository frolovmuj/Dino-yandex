// Bone Pendulum Totem: a tall carved stone totem standing in the river, with a heavy spiked crossbar that SWINGS back and forth
// around it. It never completes a circle, which is what tells it apart from the 360-degree coral rotor:
// tall face-totem instead of a low hub, dark wood beam with gold bands and cream-spiked maces instead of a flat coral bar,
// the beam banks into each swing, the totem's eyes follow it, and dotted arcs on the water mark the sweep range.
// Rest pose: the beam lies along X. Rotation about Y = swing angle (radians); the far ends sweep through +-amplitude.
// Mesh names start with "pendulum-" so view.ts can pick them as shadow casters (skip "pendulum-shadow", "pendulum-mark").
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

const materialsByScene = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function createPendulumTotemModel(scene: Scene, { length = 3.2, amplitude = 1.1 } = {}) {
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
  const stone = material('pendulum stone', 0x7f9a9c, 0.3), stoneDark = material('pendulum stone dark', 0x617d80, 0.3), cream = material('pendulum bone', 0xfff1d0, 0.6);
  const wood = material('pendulum wood', 0x6a4a3c, 0.35), gold = material('pendulum gold', 0xffc94a, 0.85), mace = material('pendulum mace', 0x4a6f78, 0.4);
  const white = material('pendulum eye', 0xffffff, 0.25), black = material('pendulum pupil', 0x1a1a1a, 0.2), brow = material('pendulum brow', 0x3d4f52, 0.3);
  const mouthMat = material('pendulum mouth', 0x2a1620, 0.2), coral = material('pendulum stop', 0xff5a4d, 0.5), foam = material('pendulum foam', 0xffffff, 0.2);
  const mark = material('pendulum mark', 0xfff1d0); mark.disableLighting = true; mark.emissiveColor = new Color3(1, 0.95, 0.8); mark.alpha = 0.6; mark.backFaceCulling = false;
  const object = new TransformNode('pendulum-totem', scene);
  type V3 = [number, number, number];
  const tag = <T extends import('@babylonjs/core/Meshes/abstractMesh.js').AbstractMesh>(mesh: T): T => {
    mesh.isPickable = false; return mesh;
  };
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = object) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 20 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return tag(mesh);
  };
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = object) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 14 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return tag(mesh);
  };
  const ring = (name: string, mat: StandardMaterial, p: V3, diameter: number, thickness: number, parent: TransformNode = object) => {
    const mesh = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 28 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.material = mat; return tag(mesh);
  };

  // pedestal in the water + foam ring
  const base = MeshBuilder.CreateCylinder('pendulum-base', { diameterTop: 2.4, diameterBottom: 3, height: 0.6, tessellation: 24 }, scene);
  base.parent = object; base.position.y = 0.3; base.material = stoneDark; tag(base);
  ring('pendulum-foam', foam, [0, 0.06, 0], 3.3, 0.14);

  // tower: three drums with bone bands, gold collar where the beam passes
  ball('pendulum-drum', stone, [0, 1.45, 0], [0.95, 0.9, 0.95]);
  ball('pendulum-drum', stoneDark, [0, 2.45, 0], [0.9, 0.85, 0.9]);
  ball('pendulum-head', stone, [0, 3.5, 0], [1, 0.95, 1]);
  ring('pendulum-band', cream, [0, 2.0, 0], 1.5, 0.18); ring('pendulum-band', cream, [0, 2.95, 0], 1.5, 0.2);
  ring('pendulum-collar', gold, [0, 1.2, 0], 2.05, 0.22);

  // face: mismatched googly eyes that follow the beam, angry brows, toothy grin, bone crown
  const eyes = ([-1, 1] as const).map(x => {
    const r = x < 0 ? 0.3 : 0.25;
    const g = new TransformNode('pendulum-eye-pivot', scene); g.parent = object; g.position.set(x * 0.38, 3.75, 0.84);
    ball('pendulum-eye', white, [0, 0, 0], [r, r, r], g);
    const pupil = ball('pendulum-pupil', black, [0, -0.02, r * 0.78], [r * 0.46, r * 0.46, r * 0.32], g);
    ball('pendulum-eye-highlight', white, [0.04, 0.05, r * 0.95], [r * 0.12, r * 0.12, r * 0.1], g);
    ball('pendulum-brow', brow, [0, r * 1.1, 0.08], [r * 1.2, 0.08, 0.11], g).rotation.z = x * 0.45;
    return { g, pupil, r };
  });
  ball('pendulum-mouth', mouthMat, [0, 3.2, 0.9], [0.5, 0.15, 0.1]);
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) cone('pendulum-tooth', cream, [x, 3.3, 0.95], [0.07, 0.14, 0.05]).rotation.x = Math.PI;
  cone('pendulum-crown', cream, [0, 4.55, 0], [0.28, 0.8, 0.28]);
  for (const s of [-1, 1]) cone('pendulum-crown', cream, [s * 0.62, 4.4, 0], [0.24, 0.65, 0.24]).rotation.z = -s * 0.5;

  // swinging crossbar: swing (yaw) -> tilt (banking around the beam axis) -> beam, bands, spikes, maces
  const swing = new TransformNode('pendulum-swing', scene); swing.parent = object; swing.position.y = 1.2;
  const tilt = new TransformNode('pendulum-tilt', scene); tilt.parent = swing;
  const beam = MeshBuilder.CreateCylinder('pendulum-beam', { diameter: 0.42, height: length * 2, tessellation: 14 }, scene);
  beam.parent = tilt; beam.rotation.z = Math.PI / 2; beam.material = wood; tag(beam);
  for (const x of [-0.8, -0.45, 0.45, 0.8]) ring('pendulum-beam-band', gold, [x * length, 0, 0], 0.55, 0.12, tilt).rotation.z = Math.PI / 2;
  for (const x of [-0.6, -0.3, 0.3, 0.6]) {
    cone('pendulum-beam-spike', cream, [x * length, 0.42, 0], [0.14, 0.5, 0.14], tilt);
    cone('pendulum-beam-spike', cream, [x * length, -0.42, 0], [0.14, 0.5, 0.14], tilt).rotation.x = Math.PI;
    cone('pendulum-beam-spike', cream, [x * length, 0, 0.42], [0.14, 0.5, 0.14], tilt).rotation.x = Math.PI / 2;
    cone('pendulum-beam-spike', cream, [x * length, 0, -0.42], [0.14, 0.5, 0.14], tilt).rotation.x = -Math.PI / 2;
  }
  const spikeBall = (x: number, r: number, n: number) => {
    ball('pendulum-mace', mace, [x, 0, 0], [r, r, r], tilt);
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, phi = i * 2.39996;
      const pivot = new TransformNode('pendulum-spike-pivot', scene); pivot.parent = tilt; pivot.position.set(x, 0, 0); pivot.rotation.y = -phi;
      const lean = new TransformNode('pendulum-spike-tilt', scene); lean.parent = pivot; lean.rotation.z = -Math.acos(y);
      cone('pendulum-spike', cream, [0, r * 0.8 + r * 0.45, 0], [r * 0.26, r * 0.9, r * 0.26], lean);
    }
  };
  spikeBall(-length, 0.62, 12); spikeBall(length, 0.62, 12);

  // dotted arcs on the water show where the maces sweep; coral stop posts mark the extremes
  const R = length + 1.1, dots = 13;
  for (const side of [-1, 1]) for (let k = 0; k < dots; k++) {
    const a = -amplitude + 2 * amplitude * k / (dots - 1), x = side * R * Math.cos(a), z = -side * R * Math.sin(a);
    if (k === 0 || k === dots - 1) { cone('pendulum-stop', coral, [x, 0.25, z], [0.16, 0.5, 0.16]); continue; }
    const d = MeshBuilder.CreateDisc('pendulum-mark', { radius: 0.13, tessellation: 12 }, scene);
    d.parent = object; d.position.set(x, 0.05, z); d.rotation.x = Math.PI / 2; d.material = mark; tag(d);
  }
  const shadowMaterial = material('pendulum contact shadow', 0x243b2b);
  shadowMaterial.alpha = 0.14; shadowMaterial.disableLighting = true; shadowMaterial.backFaceCulling = false;
  const shadow = MeshBuilder.CreateDisc('pendulum-shadow', { radius: 2.1, tessellation: 32 }, scene);
  shadow.parent = object; shadow.position.y = 0.02; shadow.rotation.x = Math.PI / 2; shadow.material = shadowMaterial; tag(shadow);

  let t = 0, prev = 0, nextBlink = 2, blink = 0;
  return {
    object, hitHalfLength: length + 0.65, amplitude,
    // angle: current swing angle in radians. Pass your simulation's angle so the model matches the hit test;
    // without it the model swings on its own (amplitude * sin).
    update(dt: number, angle?: number) {
      dt = Math.min(dt, 0.05); t += dt;
      const a = angle ?? Math.sin(t * 1.2) * amplitude;
      const vel = (a - prev) / Math.max(dt, 1e-4); prev = a;
      swing.rotation.y = a;
      const bank = Math.max(-0.2, Math.min(0.2, vel * 0.05));
      tilt.rotation.x += (bank - tilt.rotation.x) * Math.min(1, dt * 8);
      eyes.forEach(e => { e.pupil.position.x = Math.max(-1, Math.min(1, Math.sin(a) * 1.4)) * e.r * 0.4; });
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.12; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(e => { e.g.scaling.y = blink > 0 ? 0.1 : 1; });
    },
  };
}
