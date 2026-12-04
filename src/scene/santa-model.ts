// Funny chubby Santa in the same style as dino-model.ts: ellipsoid shapes, warm palette, ~5.7 units tall, faces +Z.
// Mesh names start with "santa-" so view.ts can pick them as shadow casters (skip "santa-shadow").
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

export function createSantaModel(scene: Scene, { sack = true, wave = true } = {}) {
  const material = (name: string, hex: number, gloss = 0.55) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    m.specularColor.setAll((1 - gloss) * 0.25); return m;
  };
  const red = material('santa red', 0xe84a4f), fur = material('santa fur', 0xfff8ee, 0.3), skin = material('santa skin', 0xffd7bd);
  const dark = material('santa dark', 0x2a2530, 0.3), blush = material('santa blush', 0xff8f9d), gold = material('santa gold', 0xffc94a, 0.85);
  const eyeWhite = material('santa eye', 0xffffff, 0.25), sackMat = material('santa sack', 0xb98450), rope = material('santa rope', 0xf3d27a);
  const object = new TransformNode('santa', scene);
  const body = new TransformNode('santa-body-animation', scene); body.parent = object;
  const head = new TransformNode('santa-head', scene); head.parent = body;
  type V3 = [number, number, number];
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 20 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = body) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 20 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const ring = (name: string, mat: StandardMaterial, p: V3, diameter: number, thickness: number, s: V3 = [1, 1, 1], parent: TransformNode = body) => {
    const mesh = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 32 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };

  // boots, legs, coat, fur hem, belt
  for (const x of [-1, 1]) {
    ball('santa-boot', dark, [x * 0.55, 0.28, 0.4], [0.5, 0.28, 0.72]);
    ball('santa-boot-fur', fur, [x * 0.55, 0.62, 0.18], [0.5, 0.17, 0.5]);
    ball('santa-leg', red, [x * 0.55, 1.1, 0], [0.5, 0.62, 0.5]);
  }
  ball('santa-coat', red, [0, 2.05, 0], [1.35, 1.35, 1.2]);
  ring('santa-hem', fur, [0, 1.15, 0], 2.1, 0.42, [1, 1, 0.89]);
  ring('santa-belt', dark, [0, 1.65, 0], 2.58, 0.24, [1, 1, 0.89]);
  ball('santa-buckle', gold, [0, 1.65, 1.19], [0.3, 0.27, 0.1]);
  ball('santa-buckle-center', dark, [0, 1.65, 1.27], [0.17, 0.14, 0.05]);
  for (const y of [2.45, 2.85]) ball('santa-button', dark, [0, y, 1.2 * Math.sqrt(1 - ((y - 2.05) / 1.35) ** 2) + 0.01], [0.09, 0.09, 0.07]);

  // arms: [0] hangs, [1] waves
  const arms = [-1, 1].map(x => {
    const g = new TransformNode('santa-arm', scene); g.position.set(x * 1.2, 2.65, 0.1); g.parent = body;
    ball('santa-sleeve', red, [0, -0.55, 0], [0.34, 0.62, 0.34], g);
    ball('santa-cuff', fur, [0, -1.08, 0], [0.38, 0.14, 0.38], g);
    ball('santa-mitten', dark, [0, -1.3, 0], [0.3, 0.3, 0.3], g);
    return g;
  });

  // head: face, big round nose, cheeks, brows, mustache, beard, hat
  ball('santa-face', skin, [0, 3.6, 0.15], [0.95, 0.9, 0.9], head);
  ball('santa-nose', blush, [0, 3.5, 1.04], [0.2, 0.19, 0.18], head);
  for (const x of [-1, 1]) {
    ball('santa-cheek', blush, [x * 0.62, 3.4, 0.78], [0.2, 0.15, 0.1], head);
    ball('santa-brow', fur, [x * 0.33, 4.0, 0.82], [0.3, 0.09, 0.14], head).rotation.z = -x * 0.15;
    ball('santa-mustache', fur, [x * 0.28, 3.32, 0.98], [0.34, 0.15, 0.17], head).rotation.z = x * 0.3;
    ball('santa-beard-puff', fur, [x * 0.62, 3.1, 0.45], [0.4, 0.5, 0.4], head);
  }
  ball('santa-beard', fur, [0, 2.85, 0.6], [0.85, 0.7, 0.6], head);
  ball('santa-beard-tuft', fur, [0, 2.35, 0.9], [0.55, 0.45, 0.4], head);
  const eyes = ([-1, 1] as const).map(x => {
    const g = new TransformNode('santa-eye-pivot', scene); g.parent = head; g.position.set(x * 0.32, 3.72, 0.92);
    ball('santa-eye', eyeWhite, [0, 0, 0], [0.15, 0.15, 0.15], g);
    ball('santa-pupil', dark, [0, -0.01, 0.1], [0.085, 0.085, 0.07], g);
    ball('santa-eye-highlight', eyeWhite, [0.03, 0.03, 0.15], [0.03, 0.03, 0.03], g);
    return g;
  });
  ring('santa-hat-band', fur, [-0.12, 4.08, 0.1], 1.9, 0.38, [1, 1, 1], head).rotation.z = -0.3;
  cone('santa-hat', red, [0.1, 4.75, 0.1], [0.95, 1.5, 0.95], head).rotation.z = -0.3;
  ball('santa-hat-pompom', fur, [0.32, 5.47, 0.1], [0.26, 0.26, 0.26], head);

  // gift sack (does not bob with Santa)
  if (sack) {
    ball('santa-sack', sackMat, [1.9, 0.95, -0.4], [0.85, 0.95, 0.8], object);
    ball('santa-sack-top', sackMat, [1.9, 1.9, -0.4], [0.3, 0.3, 0.3], object);
    ring('santa-sack-rope', rope, [1.9, 1.68, -0.4], 0.5, 0.1, [1, 1, 1], object);
  }
  const shadowMaterial = material('santa contact shadow', 0x243b2b);
  shadowMaterial.alpha = 0.12; shadowMaterial.disableLighting = true; shadowMaterial.backFaceCulling = false;
  const shadow = MeshBuilder.CreateDisc('santa-shadow', { radius: 1.9, tessellation: 32 }, scene);
  shadow.parent = object; shadow.position.y = 0.015; shadow.rotation.x = Math.PI / 2; shadow.scaling.y = 1.2; shadow.material = shadowMaterial;

  let t = 0, nextBlink = 2, blink = 0, waving = wave;
  return {
    object,
    setWaving(on: boolean) { waving = on; },
    update(dt: number) {
      dt = Math.min(dt, 0.05); t += dt;
      body.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05; // ho-ho-ho bounce
      head.rotation.z = Math.sin(t * 1.6) * 0.05; head.rotation.x = Math.sin(t * 2.2) * 0.03;
      arms[0].rotation.z = -0.28 + Math.sin(t * 2.2) * 0.05;
      arms[1].rotation.z = waving ? 2.35 + Math.sin(t * 8) * 0.3 : 0.28 + Math.sin(t * 2.2 + 1) * 0.05;
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.14; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(g => { g.scaling.y = blink > 0 ? 0.1 : 1; });
    },
  };
}