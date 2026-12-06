// Grumpy spiky rock hazard, same style as dino-model.ts: ellipsoids, big mismatched eyes, warm accents.
// Cool purple-grey body + hot coral spikes with cream tips read as "danger" against the warm canyon.
// Body radius is ~1, spike tips reach ~1.85 (see tipRadius). Faces +Z: rotate by Math.PI to face the oncoming raft.
// Mesh names start with "spiky-" so view.ts can pick them as shadow casters (skip "spiky-shadow").
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

const shapesByScene = new WeakMap<Scene, Map<string, Mesh>>();
const materialsByScene = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function createSpikyRockModel(scene: Scene, { spikes = 22 } = {}) {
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
  const rock = material('spiky rock', 0x5d5470, 0.35), rockDark = material('spiky rock dark', 0x4a4260, 0.3), rockLight = material('spiky rock light', 0x7a7090, 0.4);
  const spikeMat = material('spiky spike', 0xff5a4d, 0.55), tipMat = material('spiky tip', 0xfff1d0, 0.6);
  const white = material('spiky eye', 0xffffff, 0.25), black = material('spiky pupil', 0x1a1a1a, 0.2);
  const teethMat = material('spiky teeth', 0xfff6e0, 0.4), mouthMat = material('spiky mouth', 0x2a1620, 0.2);
  const object = new TransformNode('spiky-rock', scene);
  const body = new TransformNode('spiky-rock-animation', scene); body.parent = object;
  type V3 = [number, number, number];
  const tag = <T extends import('@babylonjs/core/Meshes/abstractMesh.js').AbstractMesh>(mesh: T): T => {
    mesh.isPickable = false; mesh.metadata = { biomeId: 'shared', role: 'obstacle', physical: true };
    return mesh;
  };
  // Identical details share one GPU shape per material. Every instance still
  // has its own parent/pose, so blinking and breathing remain independent.
  let shapes = shapesByScene.get(scene);
  if (!shapes) { shapes = new Map(); shapesByScene.set(scene, shapes); }
  const shape = (kind: 'ball' | 'cone', name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode) => {
    const key = `${kind}/${mat.uniqueId}`;
    let source = shapes.get(key);
    const mesh = source ? source.createInstance(name) : (source = kind === 'ball'
      ? MeshBuilder.CreateSphere(name, { diameter: 2, segments: 20 }, scene)
      : MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 14 }, scene));
    if (!shapes.has(key)) { source.material = mat; shapes.set(key, source); }
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); return tag(mesh);
  };
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => shape('ball', name, mat, p, s, parent);
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => shape('cone', name, mat, p, s, parent);

  // body + lumps (kept to the sides and back so the face stays clear)
  ball('spiky-body', rock, [0, 0.95, 0], [1, 0.85, 1]);
  ball('spiky-lump', rockLight, [0.95, 0.65, -0.2], [0.35, 0.3, 0.4]);
  ball('spiky-lump', rockDark, [-0.92, 0.5, -0.3], [0.34, 0.3, 0.38]);
  ball('spiky-lump', rockDark, [0.2, 1.65, -0.3], [0.5, 0.38, 0.5]);
  ball('spiky-lump', rockLight, [-0.4, 0.35, -0.8], [0.45, 0.35, 0.4]);

  // spikes spread evenly over the sphere (Fibonacci), none underneath and none across the face
  const pivots: TransformNode[] = [];
  for (let i = 0; i < spikes; i++) {
    const y = 1 - 2 * (i + 0.5) / spikes, r = Math.sqrt(1 - y * y), phi = i * 2.39996, dz = Math.sin(phi) * r;
    if (y < -0.25 || (dz > 0.45 && y > -0.1 && y < 0.75)) continue;
    const pivot = new TransformNode('spiky-spike-pivot', scene); pivot.parent = body; pivot.position.set(0, 0.95, 0); pivot.rotation.y = -phi;
    const tilt = new TransformNode('spiky-spike-tilt', scene); tilt.parent = pivot; tilt.rotation.z = -Math.acos(y);
    const len = 0.8 + 0.35 * ((i * 7) % 5) / 4;
    cone('spiky-spike', spikeMat, [0, 0.72 + len / 2, 0], [0.22, len, 0.22], tilt);
    cone('spiky-spike-tip', tipMat, [0, 0.72 + len * 0.815 + 0.004, 0], [0.09, len * 0.37, 0.09], tilt);
    pivots.push(pivot);
  }

  // face: mismatched angry eyes, slanted brows, toothy grin
  const eyes = ([-1, 1] as const).map(x => {
    const r = x < 0 ? 0.29 : 0.23;
    const g = new TransformNode('spiky-eye-pivot', scene); g.parent = body; g.position.set(x * 0.38, 1.2, 0.8);
    ball('spiky-eye', white, [0, 0, 0], [r, r, r], g);
    const pupil = ball('spiky-pupil', black, [-x * 0.04, -0.02, r * 0.78], [r * 0.46, r * 0.46, r * 0.32], g);
    ball('spiky-eye-highlight', white, [0.04, 0.05, r * 0.95], [r * 0.12, r * 0.12, r * 0.1], g);
    ball('spiky-brow', rockDark, [x * 0.4, 1.55, 0.62], [0.32, 0.09, 0.13]).rotation.z = x * 0.45;
    return { g, pupil, base: -x * 0.04, r };
  });
  ball('spiky-mouth', mouthMat, [0, 0.7, 0.9], [0.52, 0.2, 0.12]);
  for (const x of [-0.3, -0.1, 0.1, 0.3]) cone('spiky-tooth', teethMat, [x, 0.8, 0.99], [0.07, 0.13, 0.05]).rotation.x = Math.PI;
  for (const x of [-0.2, 0, 0.2]) cone('spiky-tooth', teethMat, [x, 0.6, 0.99], [0.06, 0.1, 0.05]);

  const shadowMaterial = material('spiky contact shadow', 0x243b2b);
  shadowMaterial.alpha = 0.14; shadowMaterial.disableLighting = true; shadowMaterial.backFaceCulling = false;
  const shadow = MeshBuilder.CreateDisc('spiky-shadow', { radius: 1.5, tessellation: 32 }, scene);
  shadow.parent = object; shadow.position.y = 0.015; shadow.rotation.x = Math.PI / 2; shadow.material = shadowMaterial;
  shadow.metadata = { biomeId: 'shared', role: 'decoration' }; shadow.isPickable = false;

  let t = 0, nextBlink = 1.5, blink = 0, lookX = 0;
  return {
    object, bodyRadius: 1, tipRadius: 1.85,
    // look: -1 (raft is to its left) .. 1 (right), in the rock's own frame; the eyes follow the player
    setLook(x: number) { lookX = Math.max(-1, Math.min(1, x)); },
    update(dt: number) {
      dt = Math.min(dt, 0.05); t += dt;
      body.position.y = Math.abs(Math.sin(t * 1.9)) * 0.04;
      body.rotation.z = Math.sin(t * 1.3) * 0.03;
      pivots.forEach((p, i) => p.scaling.setAll(1 + Math.sin(t * 3 + i * 1.3) * 0.05)); // spikes "breathe"
      const k = 0.18 + 0.17 * Math.sin(t * 4); tipMat.emissiveColor.copyFromFloats(k * 0.9, k * 0.6, k * 0.3); // warning pulse
      eyes.forEach(e => { e.pupil.position.x = e.base * e.r / 0.26 + lookX * e.r * 0.4; });
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.12; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(e => { e.g.scaling.y = blink > 0 ? 0.1 : 1; });
    },
  };
}
