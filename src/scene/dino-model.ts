// Babylon.js port of the createDino() model supplied by the user in this chat.
// Source proportions and colours are preserved; jaw/mouth anchors support fire.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';

export function createDinoModel(scene: Scene, { color = 0x5fcf6b, hat = true } = {}) {
  const material = (name: string, hex: number, gloss = 0.65) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    m.specularColor.setAll((1 - gloss) * 0.25); return m;
  };
  const green = material('dino supplied green', color), belly = material('dino supplied belly', 0xf6e7a6);
  const orange = material('dino supplied orange', 0xff9f43), white = material('dino supplied white', 0xffffff, 0.25);
  const black = material('dino supplied black', 0x1a1a1a, 0.2), pink = material('dino supplied pink', 0xff7f9d);
  const hatMaterial = material('dino supplied purple hat', 0x7b5cff);
  const object = new TransformNode('supplied-dinosaur', scene);
  const dino = new TransformNode('dino-body-animation', scene); dino.parent = object;
  const head = new TransformNode('dino-head', scene); head.parent = dino;
  type Triple = [number, number, number];
  const ball = (name: string, mat: StandardMaterial, p: Triple, s: Triple, parent = dino) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 20 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const cone = (name: string, mat: StandardMaterial, p: Triple, s: Triple, parent = dino) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 16 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  ball('dino-body', green, [0, 1.3, -0.2], [1.15, 1.2, 1.35]);
  ball('dino-belly', belly, [0, 1.15, 0.4], [0.9, 1, 0.95]);
  for (const x of [-1, 1]) {
    ball('dino-leg', green, [x * 0.65, 0.55, 0.2], [0.42, 0.5, 0.5]);
    ball('dino-foot', green, [x * 0.65, 0.2, 0.55], [0.5, 0.22, 0.72]);
    for (const toe of [-0.2, 0, 0.2]) ball('dino-claw', white, [x * 0.65 + toe, 0.2, 1.2], [0.09, 0.09, 0.12]);
  }
  const arms = [-1, 1].map(x => {
    const g = new TransformNode('dino-arm', scene); g.position.set(x * 0.95, 1.5, 0.55); g.parent = dino;
    ball('dino-hand', green, [x * 0.1, 0, 0.25], [0.15, 0.15, 0.4], g); return g;
  });
  for (const [z, y] of [[0, 2.45], [-0.5, 2.45], [-1, 2.28]]) {
    cone('dino-back-spike', orange, [0, y + 0.2, z], [0.3, 0.55, 0.3]).rotation.x = -0.3;
  }
  const tailBase = new TransformNode('dino-tail-base', scene); tailBase.parent = dino;
  tailBase.position.set(0, 1.1, -1.35); tailBase.rotation.x = 0.25;
  const tail: TransformNode[] = []; let parent = tailBase;
  for (let i = 0; i < 6; i++) {
    const g = new TransformNode(`dino-tail-segment-${i}`, scene); g.parent = parent;
    g.position.z = i ? -0.5 + i * 0.04 : 0; g.rotation.x = 0.08;
    const r = 0.62 - i * 0.09;
    ball('dino-tail-shape', green, [0, 0, 0], [r, r, r * 1.15], g);
    if (i < 5) cone('dino-tail-spike', orange, [0, r * 0.85, 0], [r * 0.4, r * 0.7, r * 0.4], g);
    tail.push(g); parent = g;
  }
  ball('dino-skull', green, [0, 2.7, 0.6], [1.15, 1.05, 1.1], head);
  ball('dino-muzzle', green, [0, 2.5, 1.6], [0.72, 0.52, 0.6], head);
  for (const x of [-1, 1]) {
    ball('dino-nostril', black, [x * 0.2, 2.66, 2.1], [0.06, 0.05, 0.05], head);
    ball('dino-cheek', pink, [x * 0.82, 2.45, 1.35], [0.22, 0.15, 0.12], head);
  }
  const smilePath = Array.from({ length: 25 }, (_, i) => {
    const a = i / 24 * Math.PI; return new Vector3(Math.cos(a) * 0.32, -Math.sin(a) * 0.32, 0);
  });
  const smile = MeshBuilder.CreateTube('dino-smile', { path: smilePath, radius: 0.04, tessellation: 8 }, scene);
  smile.parent = head; smile.position.set(0, 2.46, 2.0); smile.material = black;
  const cavity = ball('dino-open-mouth', black, [0, 2.28, 2.08], [0.48, 0.02, 0.12], head);
  cavity.isVisible = false;
  const jaw = new TransformNode('dino-jaw', scene); jaw.parent = head; jaw.position.set(0, 2.12, 1.5);
  ball('dino-lower-jaw', green, [0, 0.02, 0.3], [0.58, 0.14, 0.58], jaw);
  ball('dino-tongue', pink, [0.1, 0.1, 0.52], [0.13, 0.07, 0.2], jaw);
  const eyes = ([-1, 1] as const).map(x => {
    const r = x < 0 ? 0.46 : 0.3, off = x < 0 ? 0.12 : 0.1;
    const g = new TransformNode('dino-eye-pivot', scene); g.parent = head; g.position.set(x * 0.5, 3.3, 1.3);
    ball(x < 0 ? 'dino-eye-left' : 'dino-eye-right', white, [0, 0, 0], [r, r, r], g);
    ball('dino-pupil', black, [-x * off, 0, r * 0.78], [r * 0.45, r * 0.45, r * 0.3], g);
    ball('dino-eye-highlight', white, [-x * off + 0.04, 0.05, r * 0.95], [r * 0.12, r * 0.12, r * 0.1], g);
    return g;
  });
  if (hat) {
    cone('dino-party-hat', hatMaterial, [0.15, 4.2, 0.5], [0.42, 0.95, 0.42], head).rotation.z = -0.25;
    ball('dino-hat-pompom', orange, [0.27, 4.7, 0.5], [0.12, 0.12, 0.12], head);
  }
  const shadowMaterial = material('dino contact shadow', 0x243b2b);
  shadowMaterial.alpha = 0.12; shadowMaterial.disableLighting = true;
  const shadow = MeshBuilder.CreateDisc('dino-shadow', { radius: 1.7, tessellation: 32 }, scene);
  shadow.parent = object; shadow.position.y = 0.015; shadow.rotation.x = Math.PI / 2; shadow.scaling.y = 1.3;
  shadow.material = shadowMaterial; shadowMaterial.backFaceCulling = false;
  const mouth = new TransformNode('dino-mouth-emitter', scene); mouth.parent = head; mouth.position.set(0, 2.32, 2.25);
  let t = 0, nextBlink = 2, blink = 0, opening = 0;
  return {
    object, mouth,
    update(dt: number, mouthOpen = 0) {
      dt = Math.min(dt, 0.05); t += dt;
      opening += (mouthOpen - opening) * Math.min(1, dt * 20);
      dino.position.y = Math.abs(Math.sin(t * 2.2)) * 0.06;
      dino.rotation.z = Math.sin(t * 1.4) * 0.03;
      head.rotation.z = Math.sin(t * 1.7) * 0.07 * (1 - opening * 0.75);
      head.rotation.x = Math.sin(t * 2.2) * 0.03;
      tail.forEach((g, i) => { g.rotation.y = Math.sin(t * 4 - i * 0.7) * 0.28; });
      arms.forEach((a, i) => { a.rotation.x = -0.3 + Math.sin(t * 6 + i * 1.6) * 0.5; });
      nextBlink -= dt;
      if (nextBlink < 0) { blink = 0.14; nextBlink = 1.5 + Math.random() * 3; }
      blink -= dt; eyes.forEach(g => { g.scaling.y = blink > 0 ? 0.1 : 1; });
      jaw.rotation.x = opening * 0.6;
      cavity.isVisible = opening > 0.03; cavity.scaling.y = 0.02 + opening * 0.3;
      smile.isVisible = opening < 0.15;
    },
  };
}
