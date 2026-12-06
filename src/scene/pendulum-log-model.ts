import { HANGING_LOG } from '../game/pendulum-geometry.ts';
// Swinging log on a vine ("pendulum" hazard), same style as dino-model.ts. The vine itself is drawn by your code.
//
// Rig:  rig    = the suspension point (put it above the river, e.g. y = halfLength + 1.8 so the log skims the water at the centre).
//       object = the weight; its origin is the CENTRE OF THE TOP HOOK, hanging halfLength below the rig. Draw the vine from rig to object.
// Swing: update(dt, angle) sets rig.rotation.z = angle (radians, +-1.1), so the log swings across the river along world X.
// Log: ~1.05 m thick, 1.8 m long along X, hook ring on top, iron bands, bark, knots, wet shine, dripping water, grumpy face on the -Z side
//      (toward the camera that follows the raft). Secondary motion: the weight lags behind the swing and twists slightly.
// Mesh names start with "pendulum-" so view.ts can pick them as shadow casters (skip "pendulum-zone").
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

export function createPendulumLogModel(scene: Scene, { halfLength = 3.85 } = {}) {
  const material = (name: string, hex: number, gloss = 0.5) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    m.specularColor.setAll((1 - gloss) * 0.25); return m;
  };
  const wood = material('log wood', 0x8a5a3b), woodLight = material('log wood light', 0xc99560, 0.4), woodDark = material('log wood dark', 0x5e3a28, 0.3);
  wood.specularColor = new Color3(0.55, 0.55, 0.5); wood.specularPower = 48; // wet shine
  const iron = material('log iron', 0x3d4553, 0.75), cream = material('log tooth', 0xfff1d0, 0.6), white = material('log eye', 0xffffff, 0.25);
  const black = material('log pupil', 0x1a1a1a, 0.2), brow = material('log brow', 0x3a2418, 0.3), mouthMat = material('log mouth', 0x2a1620, 0.2);
  const drip = material('log drip', 0x7fd4e8, 0.9); drip.emissiveColor = new Color3(0.2, 0.45, 0.55); drip.alpha = 0.85;
  const endMat = material('log end', 0xe8c48f, 0.4); endMat.backFaceCulling = false;

  const rig = new TransformNode('pendulum-rig', scene);
  const object = new TransformNode('pendulum-log', scene); object.parent = rig; object.position.y = -halfLength;
  const weight = new TransformNode('pendulum-weight-animation', scene); weight.parent = object;
  const log = new TransformNode('pendulum-log-center', scene); log.parent = weight; log.position.y = -HANGING_LOG.centerBelowHook;
  type V3 = [number, number, number];
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = log) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 14 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = log) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 10 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const ring = (name: string, mat: StandardMaterial, p: V3, diameter: number, thickness: number, parent: TransformNode = log) => {
    const mesh = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 24 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.material = mat; return mesh;
  };
  const around = (angle: number) => { const n = new TransformNode('pendulum-around', scene); n.parent = log; n.rotation.x = angle; return n; }; // places parts around the log
  const onFace = (a: number) => Math.abs(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - 4.71) < 0.7; // keep decor off the face (-Z side)

  // hook ring + stem + saddle (origin = ring centre)
  ring('pendulum-hook', iron, [0, 0, 0], 0.5, 0.1, object).rotation.x = Math.PI / 2;
  const stem = MeshBuilder.CreateCylinder('pendulum-hook-stem', { diameter: 0.14, height: 0.34, tessellation: 8 }, scene);
  stem.parent = object; stem.position.y = -0.3; stem.material = iron;
  ball('pendulum-saddle', iron, [0, 0.5, 0], [0.28, 0.07, 0.2]);

  // trunk, cut ends with growth rings, bark ridges, knots
  const body = MeshBuilder.CreateCylinder('pendulum-log-body', { diameter: HANGING_LOG.radius * 2, height: HANGING_LOG.halfLengthX * 2, tessellation: 22 }, scene);
  body.parent = log; body.rotation.z = Math.PI / 2; body.material = wood;
  for (const s of [-1, 1]) {
    const cap = MeshBuilder.CreateDisc('pendulum-log-end', { radius: 0.52, tessellation: 22 }, scene);
    cap.parent = log; cap.position.x = s * 0.905; cap.rotation.y = s * Math.PI / 2; cap.material = endMat;
    for (const d of [0.36, 0.7]) ring('pendulum-log-ring', woodDark, [s * 0.91, 0, 0], d, 0.035).rotation.z = Math.PI / 2;
  }
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; if (onFace(a)) continue; ball('pendulum-bark', woodDark, [k % 2 ? 0.1 : -0.1, 0.52, 0], [0.75, 0.05, 0.09], around(a)); }
  for (const [x, a] of [[-0.3, 0.9], [0.3, 2.4], [0.1, 3.1]]) {
    const n = around(a); ball('pendulum-knot', woodLight, [x, 0.52, 0], [0.14, 0.08, 0.14], n); ring('pendulum-knot-ring', woodDark, [x, 0.57, 0], 0.24, 0.035, n);
  }
  // heavy iron bands with studs
  for (const s of [-1, 1]) {
    ring('pendulum-band', iron, [s * 0.58, 0, 0], 1.1, 0.1).rotation.z = Math.PI / 2;
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; if (!onFace(a)) ball('pendulum-stud', iron, [s * 0.58, 0.56, 0], [0.05, 0.05, 0.05], around(a)); }
  }

  // grumpy face on the -Z side (faces the camera that follows the raft)
  const face = new TransformNode('pendulum-face', scene); face.parent = log; face.rotation.y = Math.PI;
  const eyes = ([-1, 1] as const).map(x => {
    const r = x < 0 ? 0.17 : 0.14;
    const g = new TransformNode('pendulum-eye-pivot', scene); g.parent = face; g.position.set(x * 0.28, 0.12, 0.47);
    ball('pendulum-eye', white, [0, 0, 0], [r, r, r], g);
    ball('pendulum-pupil', black, [-x * 0.02, -0.01, r * 0.78], [r * 0.46, r * 0.46, r * 0.32], g);
    ball('pendulum-eye-highlight', white, [0.03, 0.04, r * 0.95], [r * 0.12, r * 0.12, r * 0.1], g);
    ball('pendulum-brow', brow, [0, r * 1.15, 0.05], [r * 1.2, 0.045, 0.06], g).rotation.z = x * 0.45;
    return g;
  });
  ball('pendulum-mouth', mouthMat, [0, -0.17, 0.49], [0.26, 0.07, 0.05], face);
  for (const x of [-0.15, -0.05, 0.05, 0.15]) cone('pendulum-tooth', cream, [x, -0.11, 0.51], [0.035, 0.07, 0.03], face).rotation.x = Math.PI;

  // water dripping off the bottom
  const drips = [-0.5, 0.1, 0.55].map((x, i) => {
    const m = MeshBuilder.CreateSphere('pendulum-drip', { diameter: 0.1, segments: 8 }, scene);
    m.parent = weight; m.material = drip; return { m, x, phase: i * 0.37 };
  });

  let t = 0, nextBlink = 2, blink = 0;
  return {
    rig, object, halfLength,
    // angle: current swing angle in radians (use your simulation's value so the model matches the hit test)
    update(dt: number, angle = 0) {
      dt = Math.min(dt, 0.05); t += dt;
      rig.rotation.z = angle;
      // Keep the physical body on the canonical rig; animate only dangling details.
      weight.rotation.set(0, 0, 0);
      for (const d of drips) {
        const age = (t * 1.1 + d.phase) % 1;
        d.m.position.set(d.x, -1.56 - age * age * 0.7, 0); d.m.scaling.y = 0.6 + age * 1.1; d.m.visibility = 1 - age * 0.9;
      }
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.12; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(g => { g.scaling.y = blink > 0 ? 0.1 : 1; });
    },
  };
}

// Dotted strip on the water that shows where the log sweeps (two dotted lines + coral posts at both extremes).
export function createSwingMarks(scene: Scene, { halfLength = 3.85, amplitude = 1.1, width = 1.3 } = {}) {
  const mat = new StandardMaterial('pendulum-zone-dots', scene);
  mat.disableLighting = true; mat.diffuseColor = Color3.Black(); mat.emissiveColor = new Color3(1, 0.95, 0.8); mat.alpha = 0.55; mat.backFaceCulling = false;
  const post = new StandardMaterial('pendulum-zone-post', scene); post.diffuseColor = Color3.FromInts(255, 90, 77); post.specularColor.setAll(0.05);
  const node = new TransformNode('pendulum-zone', scene), R = halfLength * Math.sin(amplitude);
  for (const z of [-width / 2, width / 2]) for (let x = -R; x <= R + 1e-6; x += 0.6) {
    const d = MeshBuilder.CreateDisc('pendulum-zone-dot', { radius: 0.09, tessellation: 10 }, scene);
    d.parent = node; d.position.set(x, 0.04, z); d.rotation.x = Math.PI / 2; d.material = mat;
  }
  for (const s of [-1, 1]) {
    const c = MeshBuilder.CreateCylinder('pendulum-zone-post', { diameterTop: 0, diameterBottom: 0.4, height: 0.6, tessellation: 10 }, scene);
    c.parent = node; c.position.set(s * (R + 0.35), 0.3, 0); c.material = post;
  }
  return node;
}
