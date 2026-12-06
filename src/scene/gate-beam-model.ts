// Rotating gate ("broken bridge" beam on a driftwood post), same style as dino-model.ts.
//
// Pivot: object origin = centre of the post's lower end, at the water level. The post is slim (~2.9 m above water) and NOT dangerous.
// The beam sits at y = 0.55 and spins around the post: update(dt, angle) sets spin.rotation.y = angle (or set gate.spin.rotation.y yourself).
// Beam: ~0.95 m thick visually (collision capsule 0.44 is thinner, so the visible edge is honestly dangerous).
// Length: default halfLength 5.2 (10.4 m total, the "spare" size). Call setHalfLength(3.4 .. 4.9) to match each gate; everything re-lays out.
// Ends: thickened coral caps with cream rope stripes and glowing fireflies orbiting them, so you always see where the beam ends.
// Mesh names start with "gate-" so view.ts can pick them as shadow casters (skip "gate-foam").
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';

export function createGateBeamModel(scene: Scene, { halfLength = 5.2 } = {}) {
  const material = (name: string, hex: number, gloss = 0.45) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    m.specularColor.setAll((1 - gloss) * 0.25); return m;
  };
  const plank = material('gate plank', 0xc99560, 0.35), plankDark = material('gate plank dark', 0xa9774b, 0.3), rope = material('gate rope', 0xe8d3a0, 0.25);
  const coral = material('gate coral', 0xec7a73, 0.5), iron = material('gate iron', 0x3d4553, 0.75), postWood = material('gate post', 0x7a5236, 0.3);
  const postDark = material('gate post dark', 0x5e3a28, 0.3), foam = material('gate foam', 0xffffff, 0.2);
  const glow = material('gate firefly', 0xe8ff7a); glow.disableLighting = true; glow.emissiveColor = new Color3(0.91, 1, 0.48); glow.diffuseColor = Color3.Black();
  const lantern = material('gate lantern', 0xffd36b, 0.7); lantern.emissiveColor = new Color3(1, 0.78, 0.35);
  const object = new TransformNode('gate', scene);
  const spin = new TransformNode('gate-spin', scene); spin.parent = object; spin.position.y = 0.55;
  type V3 = [number, number, number];
  const ball = (name: string, mat: StandardMaterial, p: V3, s: V3, parent: TransformNode = object) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 2, segments: 16 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat; return mesh;
  };
  const ring = (name: string, mat: StandardMaterial, p: V3, diameter: number, thickness: number, parent: TransformNode = object) => {
    const mesh = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 24 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.material = mat; return mesh;
  };
  const layout: ((h: number) => void)[] = []; // everything that depends on the beam length
  let H = halfLength;

  // slim driftwood post with root flares, rope wraps and a lantern on top (does not rotate)
  const post = MeshBuilder.CreateCylinder('gate-post', { diameterTop: 0.3, diameterBottom: 0.55, height: 3.1, tessellation: 12 }, scene);
  post.parent = object; post.position.y = 1.45; post.material = postWood;
  for (const [x, z, r] of [[0.3, 0, 0], [-0.2, 0.25, 1], [-0.1, -0.3, 2]]) ball('gate-root', postDark, [x, 0.1, z], [0.38, 0.15, 0.2]).rotation.y = r;
  [[1.2, 0.46], [1.9, 0.4], [2.6, 0.34]].forEach(([y, d]) => ring('gate-post-wrap', rope, [0, y, 0], d, 0.06));
  ring('gate-foam', foam, [0, 0.04, 0], 1.5, 0.09);
  ring('gate-lantern-ring', iron, [0, 3.0, 0], 0.34, 0.06);
  ball('gate-lantern', lantern, [0, 3.2, 0], [0.16, 0.2, 0.16]);
  const lanternCap = MeshBuilder.CreateCylinder('gate-lantern-cap', { diameterTop: 0, diameterBottom: 0.5, height: 0.22, tessellation: 10 }, scene);
  lanternCap.parent = object; lanternCap.position.y = 3.48; lanternCap.material = coral;
  ring('gate-collar', iron, [0, 0, 0], 0.62, 0.13, spin); // bearing collar on the post, spins with the beam

  // beam: core log + 8 plank slats + rope wraps
  const core = MeshBuilder.CreateCylinder('gate-core', { diameter: 0.72, height: 1, tessellation: 18 }, scene);
  core.parent = spin; core.rotation.z = Math.PI / 2; core.material = plankDark;
  layout.push(h => { core.scaling.y = 2 * h - 0.9; });
  for (let k = 0; k < 8; k++) {
    const pivot = new TransformNode('gate-slat-pivot', scene); pivot.parent = spin; pivot.rotation.x = k * Math.PI / 4;
    const slat = MeshBuilder.CreateBox('gate-slat', { width: 1, height: 0.14, depth: 0.3 }, scene);
    slat.parent = pivot; slat.position.y = 0.39; slat.material = k % 2 ? plank : plankDark;
    layout.push(h => { slat.scaling.x = 2 * h - 1.7; });
  }
  for (const f of [-0.62, -0.3, 0.3, 0.62]) {
    const wrap = ring('gate-wrap', rope, [0, 0, 0], 0.98, 0.1, spin); wrap.rotation.z = Math.PI / 2;
    layout.push(h => { wrap.position.x = f * h; });
  }
  // thick coral end caps with cream rope stripes
  for (const s of [-1, 1]) {
    const cap = MeshBuilder.CreateCylinder('gate-cap', { diameter: 1.3, height: 0.9, tessellation: 20 }, scene);
    cap.parent = spin; cap.rotation.z = Math.PI / 2; cap.material = coral;
    const tip = ball('gate-cap-tip', coral, [0, 0, 0], [0.2, 0.62, 0.62], spin);
    const stripes = [0.2, 0.7].map(o => { const r = ring('gate-cap-stripe', rope, [0, 0, 0], 1.32, 0.12, spin); r.rotation.z = Math.PI / 2; return [r, o] as const; });
    layout.push(h => { cap.position.x = s * (h - 0.45); tip.position.x = s * (h - 0.02); stripes.forEach(([r, o]) => { r.position.x = s * (h - o); }); });
  }
  // fireflies orbit both ends
  const flies = [-1, 1].flatMap(s => [0, 1, 2].map(i => {
    const m = MeshBuilder.CreateSphere('gate-firefly', { diameter: 0.15, segments: 8 }, scene);
    m.parent = spin; m.material = glow; return { m, s, i };
  }));

  const setHalfLength = (h: number) => { H = h; layout.forEach(f => f(h)); };
  setHalfLength(halfLength);
  let t = 0;
  return {
    object, spin, setHalfLength,
    get halfLength() { return H; },
    update(dt: number, angle?: number) {
      dt = Math.min(dt, 0.05); t += dt;
      if (angle !== undefined) spin.rotation.y = angle;
      for (const f of flies) {
        const a = t * (1.3 + f.i * 0.4) + f.i * 2.1 + (f.s > 0 ? 1 : 0);
        f.m.position.set(f.s * (H - 0.45) + Math.sin(a * 0.7 + f.i) * 0.55, Math.sin(a) * 0.9, Math.cos(a) * 0.9);
        f.m.visibility = 0.55 + 0.45 * Math.sin(t * 5 + f.i * 1.7 + f.s);
      }
      const k = 0.85 + Math.sin(t * 7) * 0.07 + Math.sin(t * 17) * 0.05; lantern.emissiveColor.copyFromFloats(k, k * 0.78, k * 0.35);
    },
  };
}
