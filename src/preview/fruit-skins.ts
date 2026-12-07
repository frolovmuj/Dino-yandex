import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Scene } from '@babylonjs/core/scene.js';

function mat(scene: Scene, name: string, hex: string, specular = 0.08) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex); m.specularColor.setAll(specular);
  return m;
}

function ball(scene: Scene, name: string, parent: TransformNode, p: [number, number, number], s: [number, number, number], material: StandardMaterial) {
  const m = MeshBuilder.CreateSphere(name, { diameter: 1, segments: 12 }, scene);
  m.parent = parent; m.position.set(...p); m.scaling.set(...s); m.material = material; return m;
}

function leaf(scene: Scene, name: string, parent: TransformNode, p: [number, number, number], side: number, material: StandardMaterial) {
  const m = MeshBuilder.CreateSphere(name, { diameter: 1, segments: 8 }, scene);
  m.parent = parent; m.position.set(...p); m.scaling.set(0.22, 0.58, 0.12); m.rotation.z = side * -0.72; m.material = material;
  return m;
}

function halfWedge(scene: Scene, name: string, parent: TransformNode, radius: number, depth: number, material: StandardMaterial) {
  const segments = 16, positions: number[] = [], indices: number[] = [];
  positions.push(0, 0, depth / 2);
  for (let i = 0; i <= segments; i++) { const a = Math.PI * i / segments; positions.push(Math.cos(a) * radius, Math.sin(a) * radius, depth / 2); }
  const back = segments + 2; positions.push(0, 0, -depth / 2);
  for (let i = 0; i <= segments; i++) { const a = Math.PI * i / segments; positions.push(Math.cos(a) * radius, Math.sin(a) * radius, -depth / 2); }
  for (let i = 0; i < segments; i++) {
    indices.push(0, i + 2, i + 1, back, back + i + 1, back + i + 2);
    const a = i + 1, b = i + 2, c = back + i + 1, d = back + i + 2;
    indices.push(a, b, d, a, d, c);
  }
  indices.push(1, back + 1, back + segments + 1, 1, back + segments + 1, segments + 1);
  const mesh = new Mesh(name, scene); mesh.parent = parent;
  const normals: number[] = []; VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.applyToMesh(mesh);
  mesh.material = material; material.backFaceCulling = false; material.twoSidedLighting = true; return mesh;
}

function hideSpikes(scene: Scene) {
  for (const mesh of scene.meshes) if (mesh.name === 'dino-back-spike' || mesh.name === 'dino-tail-spike') mesh.setEnabled(false);
}

export function applyBlueberryFeatures(scene: Scene) {
  hideSpikes(scene);
  const body = scene.getTransformNodeByName('dino-body-animation'), head = scene.getTransformNodeByName('dino-head');
  if (!body || !head) throw new Error('Dinosaur preview nodes are missing');
  const berry = mat(scene, 'preview-blueberry-indigo', '#424B9B', 0.025), berryLight = mat(scene, 'preview-blueberry-bloom', '#6378C7', 0.025);
  const star = mat(scene, 'preview-blueberry-calyx', '#C5C9F1', 0.03), leafDark = mat(scene, 'preview-blueberry-leaf', '#286B4D', 0.04);
  const leafLight = mat(scene, 'preview-blueberry-leaf-light', '#55A866', 0.04), lavender = mat(scene, 'preview-blueberry-bib', '#D9C8EF', 0.03);
  const addBerry = (parent: TransformNode, name: string, x: number, y: number, z: number, r: number) => {
    ball(scene, `${name}-fruit`, parent, [x, y, z], [2 * r, 2 * r, 1.84 * r], (x + y) % 2 > 0 ? berry : berryLight);
    // Five pale, raised calyx points make each berry unmistakable at preview scale.
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const petal = MeshBuilder.CreateCylinder(`${name}-star-${i}`, { diameterTop: 0.012, diameterBottom: 0.105, height: 0.07, tessellation: 5 }, scene);
      petal.parent = parent; petal.position.set(x + Math.cos(a) * r * 0.22, y + r * 0.97, z + Math.sin(a) * r * 0.22);
      petal.rotation.z = Math.cos(a) * 0.45; petal.rotation.x = Math.sin(a) * 0.35; petal.material = star;
    }
  };
  // A low, broad berry beret with raised leaves keeps the eyes and muzzle open.
  const crown: [number, number, number][] = [[-0.46, 3.88, 0.35], [0, 3.96, 0.22], [0.46, 3.88, 0.35], [-0.2, 3.83, 0.72], [0.22, 3.83, 0.72]];
  crown.forEach((p, i) => addBerry(head, `preview-blueberry-crown-${i}`, p[0], p[1], p[2], 0.31));
  for (let i = 0; i < 4; i++) leaf(scene, `preview-blueberry-crown-leaf-${i}`, head, [i % 2 ? 0.24 : -0.24, 4.02 + (i % 2) * 0.06, 0.42], i % 2 ? 1 : -1, i % 2 ? leafLight : leafDark);
  // Leaf collar, pale chest bib, shoulder clusters and a dangling tail bunch.
  const collar: [number, number, number][] = [[-0.78, 1.95, 0.96], [0.78, 1.95, 0.96], [-0.33, 1.83, 1.31], [0.33, 1.83, 1.31]];
  collar.forEach((p, i) => leaf(scene, `preview-blueberry-collar-${i}`, body, p, i % 2 ? 1 : -1, i % 2 ? leafLight : leafDark));
  const bib = MeshBuilder.CreateSphere('preview-blueberry-lavender-bib', { diameter: 1, segments: 12 }, scene);
  bib.parent = body; bib.position.set(0, 1.24, 1.36); bib.scaling.set(0.62, 0.64, 0.08); bib.material = lavender;
  for (const side of [-1, 1]) {
    addBerry(body, `preview-blueberry-shoulder-${side}`, side * 1.05, 1.82, 0.78, 0.34);
    leaf(scene, `preview-blueberry-shoulder-leaf-${side}`, body, [side * 0.8, 2.05, 0.78], side, leafLight);
  }
  const tail = scene.getTransformNodeByName('dino-tail-segment-1');
  if (tail) for (let i = 0; i < 3; i++) addBerry(tail, `preview-blueberry-tail-${i}`, (i - 1) * 0.24, 0.68, 0.08, 0.23);
}

export function applyWatermelonFeatures(scene: Scene) {
  hideSpikes(scene);
  const body = scene.getTransformNodeByName('dino-body-animation'), head = scene.getTransformNodeByName('dino-head');
  if (!body || !head) throw new Error('Dinosaur preview nodes are missing');
  const rind = mat(scene, 'preview-watermelon-rind', '#16874D', 0.035), rindLight = mat(scene, 'preview-watermelon-rind-light', '#55B957', 0.035);
  const pith = mat(scene, 'preview-watermelon-pith', '#E8F0C2', 0.025), flesh = mat(scene, 'preview-watermelon-flesh', '#F23D52', 0.04);
  const seed = mat(scene, 'preview-watermelon-seed', '#20232A', 0.02), leafMat = mat(scene, 'preview-watermelon-leaf', '#1B7548', 0.04);
  // Striped peel over the supplied green body, with a deterministic broad wavy pattern.
  const base = scene.getMaterialByName('dino supplied green');
  if (base instanceof StandardMaterial) {
    const texture = new DynamicTexture('preview-watermelon-striped-peel', { width: 256, height: 256 }, scene, false);
    const ctx = texture.getContext(); ctx.fillStyle = '#68B94C'; ctx.fillRect(0, 0, 256, 256);
    for (let x = -32; x < 300; x += 54) {
      ctx.beginPath(); for (let y = 0; y <= 256; y += 8) { const xx = x + Math.sin(y / 29 + x) * 8; if (!y) ctx.moveTo(xx, y); else ctx.lineTo(xx, y); }
      ctx.lineWidth = 18; ctx.strokeStyle = '#247A43'; ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(173,220,105,0.75)'; ctx.stroke();
    }
    texture.update(false); base.diffuseColor.set(1, 1, 1); base.diffuseTexture = texture;
  }
  const addSlice = (parent: TransformNode, name: string, radius: number, depth: number) => {
    halfWedge(scene, `${name}-green-rind`, parent, radius, depth, rind);
    const white = halfWedge(scene, `${name}-white-pith`, parent, radius * 0.84, depth * 0.45, pith); white.position.z = depth * 0.53;
    const red = halfWedge(scene, `${name}-red-flesh`, parent, radius * 0.73, depth * 0.28, flesh); red.position.z = depth * 0.82;
    // Seeds sit on the forward-facing red cut surface and remain visible from front three-quarter.
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.18 + i * 0.16), x = Math.cos(a) * radius * 0.47, y = Math.sin(a) * radius * 0.47;
      const s = MeshBuilder.CreateSphere(`${name}-seed-${i}`, { diameter: 1, segments: 8 }, scene);
      s.parent = parent; s.position.set(x, y, depth * 0.99); s.scaling.set(0.055, 0.105, 0.045); s.rotation.z = a - Math.PI / 2; s.material = seed;
    }
  };
  // Open leafy crown/helmet sits above the skull and leaves the face clear.
  ball(scene, 'preview-watermelon-cap', head, [0, 3.85, 0.26], [1.65, 0.32, 1.25], rind);
  for (let i = 0; i < 5; i++) leaf(scene, `preview-watermelon-head-leaf-${i}`, head, [(i - 2) * 0.18, 4.02 + (i % 2) * 0.06, 0.27], i - 2, i % 2 ? rindLight : leafMat);
  // Three thick layered fruit wedges form the dorsal crest.
  [
    { x: 0.56, y: 2.9, z: -0.04, r: 0.57 }, { x: 0.24, y: 2.63, z: -0.72, r: 0.55 }, { x: 0.08, y: 2.3, z: -1.32, r: 0.48 },
  ].forEach((p, i) => { const g = new TransformNode(`preview-watermelon-crest-${i}`, scene); g.parent = body; g.position.set(p.x, p.y, p.z); addSlice(g, `preview-watermelon-crest-slice-${i}`, p.r, 0.29); });
  for (const side of [-1, 1]) {
    const g = new TransformNode(`preview-watermelon-pauldron-${side}`, scene); g.parent = body; g.position.set(side * 1.03, 1.78, 0.72); g.rotation.y = side * 0.16;
    addSlice(g, `preview-watermelon-shoulder-slice-${side}`, 0.48, 0.24);
  }
  for (let i = 0; i < 3; i++) {
    const tail = scene.getTransformNodeByName(`dino-tail-segment-${i}`); if (!tail) continue;
    const r = 0.62 - i * 0.09, g = new TransformNode(`preview-watermelon-tail-slice-${i}`, scene);
    g.parent = tail; g.position.set(0, r + 0.34 * 0.4, -0.02); addSlice(g, `preview-watermelon-tail-${i}`, 0.27 - i * 0.025, 0.17);
  }
}
