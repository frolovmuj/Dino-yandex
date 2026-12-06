// Cosy snow-capped cottage in the same style as dino-model.ts: warm cream walls, red pyramid roof, glowing windows.
// ~4.6 wide, ~4.9 tall, front door faces +Z (rotate it to face the river). Optional Christmas tree to the +X side.
// Mesh names start with "house-" so view.ts can pick them as shadow casters.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Scene } from '@babylonjs/core/scene.js';

const materialsByScene = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function createHouseModel(scene: Scene, { tree = true } = {}) {
  const fromHex = (hex: number) => Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
  const material = (name: string, hex: number, gloss = 0.5) => {
    let cache = materialsByScene.get(scene);
    if (!cache) { cache = new Map(); materialsByScene.set(scene, cache); }
    let m = cache.get(name);
    if (!m) {
      m = new StandardMaterial(name, scene); m.diffuseColor = fromHex(hex);
      m.specularColor.setAll((1 - gloss) * 0.25); cache.set(name, m);
    }
    return m;
  };
  const wall = material('house wall', 0xf7e3b5, 0.3), wood = material('house wood', 0xb9774f), roof = material('house roof', 0xe8584f, 0.55);
  const snow = material('house snow', 0xf6faff, 0.2), stone = material('house stone', 0xa88e7b, 0.3), doorM = material('house door', 0x8a5a3b);
  const brick = material('house brick', 0xb5654a, 0.3), green = material('house pine', 0x3f9b5a, 0.4), green2 = material('house pine light', 0x58b36a, 0.4);
  const gold = material('house gold', 0xffc94a, 0.85), glass = material('house glass', 0xffd36b, 0.7);
  glass.emissiveColor = new Color3(0.95, 0.7, 0.28);
  const smoke = material('house smoke', 0xffffff, 0.1); smoke.emissiveColor = new Color3(0.55, 0.55, 0.55);
  const object = new TransformNode('house', scene);
  type V3 = [number, number, number];
  const place = (m: Mesh, mat: StandardMaterial, p: V3, s: V3) => {
    m.parent = object; m.position.set(...p); m.scaling.set(...s); m.material = mat; return m;
  };
  const box = (name: string, mat: StandardMaterial, p: V3, size: V3) =>
    place(MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene), mat, p, [1, 1, 1]);
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3) =>
    place(MeshBuilder.CreateSphere(name, { diameter: 2, segments: 16 }, scene), mat, p, s);
  const cone = (name: string, mat: StandardMaterial, p: V3, s: V3, tessellation = 18) =>
    place(MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: 2, height: 1, tessellation }, scene), mat, p, s);
  const ring = (name: string, mat: StandardMaterial, p: V3, diameter: number, thickness: number) =>
    place(MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 28 }, scene), mat, p, [1, 1, 1]);

  // walls, corner posts, roof (square pyramid: tessellation 4 turned 45 degrees), chimney
  box('house-skirt', stone, [0, 0.2, 0], [4, 0.4, 4]);
  box('house-wall', wall, [0, 1.55, 0], [3.8, 2.3, 3.8]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box('house-post', wood, [sx * 1.9, 1.55, sz * 1.9], [0.24, 2.3, 0.24]);
  box('house-fascia', wood, [0, 2.63, 0], [4.7, 0.14, 4.7]);
  cone('house-roof', roof, [0, 3.75, 0], [3.25, 2.1, 3.25], 4).rotation.y = Math.PI / 4;
  cone('house-roof-snow', snow, [0, 4.21, 0], [2.13, 1.34, 2.13], 4).rotation.y = Math.PI / 4;
  box('house-chimney', brick, [1.15, 4.15, -0.8], [0.6, 1.5, 0.6]);
  box('house-chimney-snow', snow, [1.15, 4.93, -0.8], [0.78, 0.16, 0.78]);

  // door with arch, knob, step, wreath
  box('house-door', doorM, [0, 1.0, 1.92], [0.9, 1.2, 0.12]);
  const arch = MeshBuilder.CreateCylinder('house-door-arch', { diameter: 0.9, height: 0.12, tessellation: 24 }, scene);
  place(arch, doorM, [0, 1.6, 1.92], [1, 1, 1]).rotation.x = Math.PI / 2;
  ball('house-knob', gold, [0.25, 1.15, 2.0], [0.06, 0.06, 0.06]);
  box('house-step', stone, [0, 0.12, 2.3], [1.5, 0.24, 0.7]);
  ring('house-wreath', green, [0, 1.85, 2.0], 0.55, 0.13).rotation.x = Math.PI / 2;
  ball('house-bow', roof, [0, 1.58, 2.05], [0.1, 0.1, 0.1]);

  // windows (front and both sides) with muntins and snowy sills
  for (const x of [-1, 1]) {
    box('house-window-frame', wood, [x * 1.1, 1.7, 1.92], [0.85, 0.85, 0.1]);
    box('house-window-glass', glass, [x * 1.1, 1.7, 1.95], [0.65, 0.65, 0.1]);
    box('house-muntin', wood, [x * 1.1, 1.7, 2.0], [0.65, 0.07, 0.06]);
    box('house-muntin', wood, [x * 1.1, 1.7, 2.0], [0.07, 0.65, 0.06]);
    box('house-sill', snow, [x * 1.1, 1.24, 2.02], [0.95, 0.1, 0.3]);
    box('house-window-frame', wood, [x * 1.92, 1.7, 0], [0.1, 0.85, 0.85]);
    box('house-window-glass', glass, [x * 1.95, 1.7, 0], [0.1, 0.65, 0.65]);
    box('house-muntin', wood, [x * 2.0, 1.7, 0], [0.06, 0.65, 0.07]);
    box('house-muntin', wood, [x * 2.0, 1.7, 0], [0.06, 0.07, 0.65]);
  }
  // snow mounds
  for (const [p, s] of [[[-1.6, 0.1, 2.7], [1.0, 0.28, 0.8]], [[1.6, 0.1, 2.75], [1.0, 0.28, 0.8]], [[-2.35, 0.12, 0.4], [0.85, 0.32, 1.5]],
    [[2.35, 0.12, -0.5], [0.85, 0.32, 1.4]], [[0, 0.1, -2.35], [2.3, 0.3, 0.8]]] as [V3, V3][]) ball('house-snow-mound', snow, p, s);

  // string lights along the eave
  const palette = [0xff4d4d, 0xffd34d, 0x4dff7a, 0x4da6ff].map(fromHex);
  const materialCache = materialsByScene.get(scene)!;
  const bulbs = Array.from({ length: 11 }, (_, i) => {
    const x = -2.2 + i * 0.44, color = palette[i % 4];
    const key = `house bulb ${i % 4}`;
    let mat = materialCache.get(key);
    if (!mat) { mat = new StandardMaterial(key, scene); mat.disableLighting = true; mat.diffuseColor = Color3.Black(); mat.emissiveColor.copyFrom(color); materialCache.set(key, mat); }
    ball('house-bulb', mat, [x, 2.55 - 0.18 * (1 - (x / 2.2) ** 2), 2.4], [0.1, 0.1, 0.1]);
    return { mat, color };
  });

  // little Christmas tree
  if (tree) {
    const tx = 3.4, tz = 1.2;
    place(MeshBuilder.CreateCylinder('house-trunk', { diameter: 0.3, height: 0.5, tessellation: 8 }, scene), wood, [tx, 0.25, tz], [1, 1, 1]);
    cone('house-pine', green, [tx, 0.95, tz], [1.0, 1.0, 1.0]); cone('house-pine', green2, [tx, 1.55, tz], [0.8, 0.9, 0.8]); cone('house-pine', green, [tx, 2.1, tz], [0.6, 0.8, 0.6]);
    ball('house-star', gold, [tx, 2.62, tz], [0.17, 0.17, 0.17]);
    const ornaments = [roof, gold, glass];
    for (let i = 0; i < 7; i++) {
      const level = i % 3, a = i * 2.4, r = [0.66, 0.59, 0.41][level], y = [0.8, 1.35, 1.95][level];
      ball('house-ornament', ornaments[i % 3], [tx + Math.cos(a) * r, y, tz + Math.sin(a) * r], [0.08, 0.08, 0.08]);
    }
  }
  // chimney smoke
  const puffs = Array.from({ length: 5 }, () => ball('house-smoke', smoke, [0, 5.1, 0], [1, 1, 1]));

  let t = 0;
  return {
    object,
    update(dt: number) {
      dt = Math.max(0, dt); t += dt;
      bulbs.forEach((b, i) => { b.color.scaleToRef(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3 + (i % 4) * 1.7)), b.mat.emissiveColor); }); // twinkle
      const f = 0.92 + Math.sin(t * 5) * 0.03 + Math.sin(t * 13) * 0.02; glass.emissiveColor.copyFromFloats(0.95 * f, 0.7 * f, 0.28 * f);
      puffs.forEach((p, i) => {
        const age = (t * 0.35 + i / puffs.length) % 1;
        p.position.set(1.15 + Math.sin(age * 6 + i) * 0.15 + age * 0.5, 5.1 + age * 2.6, -0.8 - age * 0.2);
        p.scaling.setAll(0.25 + age * 0.55); p.visibility = (1 - age) * 0.65;
      });
    },
  };
}
