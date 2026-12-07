import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Scene } from '@babylonjs/core/scene.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';

export type SkinTheme = 'mandarin' | 'ice';

function makeMaterial(scene: Scene, name: string, color: string, specular = 0.1) {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.FromHexString(color);
  material.specularColor.setAll(specular);
  return material;
}

function halfDisk(scene: Scene, name: string, radius: number, depth: number, material: StandardMaterial, parent: TransformNode) {
  const arcSegments = 18;
  const mesh = new Mesh(name, scene);
  mesh.parent = parent;
  const positions: number[] = [], indices: number[] = [];
  positions.push(0, 0, depth / 2);
  for (let i = 0; i <= arcSegments; i++) {
    const angle = Math.PI * i / arcSegments;
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, depth / 2);
  }
  const backCenter = arcSegments + 2;
  positions.push(0, 0, -depth / 2);
  for (let i = 0; i <= arcSegments; i++) {
    const angle = Math.PI * i / arcSegments;
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, -depth / 2);
  }
  for (let i = 0; i < arcSegments; i++) {
    indices.push(0, i + 1, i + 2);
    indices.push(backCenter, backCenter + i + 2, backCenter + i + 1);
    const frontA = i + 1, frontB = i + 2, backA = backCenter + i + 1, backB = backCenter + i + 2;
    indices.push(frontA, backA, backB, frontA, backB, frontB);
  }
  // Close both halves of the straight lower edge.
  const rightFront = 1, rightBack = backCenter + 1;
  const leftFront = arcSegments + 1, leftBack = backCenter + arcSegments + 1;
  indices.push(rightFront, rightBack, leftBack, rightFront, leftBack, leftFront);
  const data = new VertexData();
  data.positions = positions; data.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals); data.normals = normals;
  data.applyToMesh(mesh);
  mesh.material = material;
  material.backFaceCulling = false; material.twoSidedLighting = true;
  return mesh;
}

function tube(scene: Scene, name: string, points: readonly [number, number, number][], radius: number, material: StandardMaterial, parent: TransformNode) {
  const mesh = MeshBuilder.CreateTube(name, { path: points.map(p => new Vector3(...p)), radius, tessellation: 6 }, scene);
  mesh.parent = parent; mesh.material = material;
  return mesh;
}

function surfaceMesh(scene: Scene, name: string, vertices: readonly [number, number, number][], triangles: readonly number[], material: StandardMaterial, parent: TransformNode) {
  const mesh = new Mesh(name, scene); mesh.parent = parent;
  const positions = vertices.flatMap(vertex => [...vertex]);
  const indices = [...triangles];
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.applyToMesh(mesh);
  mesh.material = material; material.backFaceCulling = false; material.twoSidedLighting = true;
  return mesh;
}

function diamondLeaf(scene: Scene, name: string, parent: TransformNode, side: -1 | 1, baseY: number, tipY: number, baseZ: number, tipZ: number, width: number, material: StandardMaterial) {
  const baseX = side * 0.15, tipX = side * 0.82;
  const midX = (baseX + tipX) / 2, midY = (baseY + tipY) / 2, midZ = (baseZ + tipZ) / 2;
  const vertices: [number, number, number][] = [
    [baseX, baseY, baseZ], [midX - side * width * 0.46, midY + 0.04, midZ],
    [midX + side * width * 0.46, midY - 0.02, midZ + 0.015], [tipX, tipY, tipZ],
    [midX, midY + 0.12, midZ + 0.13],
  ];
  return surfaceMesh(scene, name, vertices, [0, 1, 4, 1, 3, 4, 3, 2, 4, 2, 0, 4], material, parent);
}

function mandarinFeatures(scene: Scene) {
  const body = scene.getTransformNodeByName('dino-body-animation');
  const head = scene.getTransformNodeByName('dino-head');
  if (!body || !head) throw new Error('Dinosaur body nodes are missing from preview scene');
  const leaf = makeMaterial(scene, 'preview-mandarin-leaf', '#258247', 0.06);
  const leafLight = makeMaterial(scene, 'preview-mandarin-leaf-light', '#64B84A', 0.05);
  const rind = makeMaterial(scene, 'preview-mandarin-rind', '#F8D985', 0.04);
  const flesh = makeMaterial(scene, 'preview-mandarin-flesh', '#F2A928', 0.06);
  const pith = makeMaterial(scene, 'preview-mandarin-pith', '#FFF0C2', 0.02);

  const stem = MeshBuilder.CreateCylinder('preview-mandarin-stem', { diameterTop: 0.12, diameterBottom: 0.17, height: 0.42, tessellation: 9 }, scene);
  stem.parent = head; stem.position.set(0, 4.03, 0.48); stem.rotation.z = -0.13; stem.material = leaf;
  for (const [index, side] of ([-1, 1] as const).entries()) {
    const bladeMaterial = side < 0 ? leaf : leafLight;
    diamondLeaf(scene, `preview-mandarin-leaf-${index}`, head, side, 4.0, 5.02, 0.22, 0.4, 0.62, bladeMaterial);
    tube(scene, `preview-mandarin-leaf-vein-${index}`, [[side * 0.15, 4.0, 0.24], [side * 0.49, 4.5, 0.41], [side * 0.82, 5.02, 0.42]], 0.026, leaf, head);
  }

  // Leafy collar flares from the neck, below the cheeks and clear of the muzzle.
  const collar = [
    { side: -1, x: -0.78, y: 1.95, z: 0.92, tilt: -1 }, { side: 1, x: 0.78, y: 1.95, z: 0.92, tilt: 1 },
    { side: -1, x: -0.34, y: 1.82, z: 1.28, tilt: -1 }, { side: 1, x: 0.34, y: 1.82, z: 1.28, tilt: 1 },
  ] as const;
  collar.forEach(({ x, y, z, tilt }, index) => {
    const frill = MeshBuilder.CreateSphere(`preview-mandarin-collar-leaf-${index}`, { diameter: 1, segments: 8 }, scene);
    frill.parent = body; frill.position.set(x, y, z); frill.scaling.set(0.45, 0.17, 0.55);
    frill.rotation.y = tilt * 0.4; frill.rotation.z = tilt * 0.32; frill.material = index % 2 ? leaf : leafLight;
  });

  // Rounded rind pauldrons make this read as a fruit costume, not a recolored body.
  for (const side of [-1, 1]) {
    const shoulder = MeshBuilder.CreateSphere(`preview-mandarin-rind-pauldron-${side}`, { diameter: 1, segments: 10 }, scene);
    shoulder.parent = body; shoulder.position.set(side * 1.03, 1.76, 0.61); shoulder.scaling.set(0.46, 0.38, 0.33); shoulder.material = rind;
    const shoulderFlesh = MeshBuilder.CreateSphere(`preview-mandarin-pauldron-flesh-${side}`, { diameter: 1, segments: 10 }, scene);
    shoulderFlesh.parent = body; shoulderFlesh.position.set(side * 1.08, 1.77, 0.71); shoulderFlesh.scaling.set(0.34, 0.28, 0.29); shoulderFlesh.material = flesh;
  }

  // Three thick semicircular rind-and-flesh wedges replace the original spike silhouette.
  const crest = [
    { x: 1.02, z: -0.18, y: 2.72, r: 0.58 },
    { x: 0.68, z: -0.82, y: 2.82, r: 0.53 },
    { x: 0.38, z: -1.28, y: 2.66, r: 0.46 },
  ];
  crest.forEach(({ x, z, y, r }, index) => {
    const segment = new TransformNode(`preview-mandarin-crest-${index}`, scene); segment.parent = body; segment.position.set(x, y, z);
    halfDisk(scene, `preview-mandarin-rind-wedge-${index}`, r, 0.3, rind, segment);
    const center = halfDisk(scene, `preview-mandarin-flesh-wedge-${index}`, r * 0.76, 0.055, flesh, segment);
    center.position.z = 0.18;
    const back = halfDisk(scene, `preview-mandarin-flesh-wedge-back-${index}`, r * 0.72, 0.055, flesh, segment);
    back.position.z = -0.18;
    const veins = [-0.55, 0, 0.55];
    veins.forEach((angle, line) => tube(scene, `preview-mandarin-membrane-${index}-${line}`,
      [[0, 0.025, 0.215], [Math.cos(Math.PI / 2 + angle) * r * 0.72, Math.sin(Math.PI / 2 + angle) * r * 0.72, 0.215]],
      0.018, pith, segment));
    veins.forEach((angle, line) => tube(scene, `preview-mandarin-membrane-back-${index}-${line}`,
      [[0, 0.025, -0.215], [Math.cos(Math.PI / 2 + angle) * r * 0.69, Math.sin(Math.PI / 2 + angle) * r * 0.69, -0.215]],
      0.018, pith, segment));
  });
  for (let i = 0; i < 3; i++) {
    const tail = scene.getTransformNodeByName(`dino-tail-segment-${i}`);
    if (!tail) continue;
    const r = 0.62 - i * 0.09, wedgeSize = 0.25 - i * 0.025;
    const wedge = new TransformNode(`preview-mandarin-tail-wedge-${i}`, scene);
    wedge.parent = tail; wedge.position.set(0, r * 0.72, -0.02);
    halfDisk(scene, `preview-mandarin-tail-rind-${i}`, wedgeSize, 0.16, rind, wedge);
    const filling = halfDisk(scene, `preview-mandarin-tail-flesh-${i}`, wedgeSize * 0.74, 0.035, flesh, wedge);
    filling.position.z = 0.09;
    tube(scene, `preview-mandarin-tail-membrane-${i}`, [[0, 0.02, 0.112], [0, wedgeSize * 0.66, 0.112]], 0.012, pith, wedge);
  }

  // One large cross-section on the visible flank makes the fruit theme read at a glance.
    const slice = new TransformNode('preview-mandarin-flank-slice', scene); slice.parent = body; slice.position.set(1.2, 1.52, -0.22);
  const outer = MeshBuilder.CreateCylinder('preview-mandarin-flank-rind', { diameter: 1.18, height: 0.22, tessellation: 32 }, scene);
  outer.parent = slice; outer.rotation.z = Math.PI / 2; outer.material = rind;
  const inner = MeshBuilder.CreateCylinder('preview-mandarin-flank-flesh', { diameter: 1.0, height: 0.05, tessellation: 32 }, scene);
  inner.parent = slice; inner.position.x = 0.12; inner.rotation.z = Math.PI / 2; inner.material = flesh;
  const center = MeshBuilder.CreateSphere('preview-mandarin-flank-center', { diameter: 1, segments: 12 }, scene);
  center.parent = slice; center.position.set(0.16, 0, 0); center.scaling.set(0.035, 0.19, 0.19); center.material = pith;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 2 * i / 6;
    tube(scene, `preview-mandarin-flank-membrane-${i}`,
      [[0.17, 0, 0], [0.17, Math.cos(a) * 0.44, Math.sin(a) * 0.44]], 0.024, pith, slice);
  }
}

function iceFeatures(scene: Scene) {
  const body = scene.getTransformNodeByName('dino-body-animation');
  const head = scene.getTransformNodeByName('dino-head');
  if (!body || !head) throw new Error('Dinosaur body nodes are missing from preview scene');
  const crystal = makeMaterial(scene, 'preview-ice-crystal', '#65C8E8', 0.24);
  crystal.emissiveColor = Color3.FromHexString('#0B2935');
  const frost = makeMaterial(scene, 'preview-ice-frost', '#DDF8FF', 0.16);
  const snow = makeMaterial(scene, 'preview-ice-snowflake', '#F4FCFF', 0.08);
  const emblem = makeMaterial(scene, 'preview-ice-emblem', '#285F79', 0.12);

  const addCrystal = (name: string, parent: TransformNode, x: number, y: number, z: number, height: number, width: number, material = crystal, tilt = 0) => {
    const group = new TransformNode(name, scene); group.parent = parent; group.position.set(x, y, z); group.rotation.z = tilt;
    const prism = MeshBuilder.CreateCylinder(`${name}-prism`, { diameterTop: width * 0.56, diameterBottom: width, height: height * 0.72, tessellation: 5 }, scene);
    prism.parent = group; prism.position.y = -height * 0.14; prism.material = material;
    const tip = MeshBuilder.CreateCylinder(`${name}-tip`, { diameterTop: 0.018, diameterBottom: width * 0.56, height: height * 0.28, tessellation: 5 }, scene);
    tip.parent = group; tip.position.y = height * 0.36; tip.material = material;
    return group;
  };

  // Three tall, visibly faceted crystals form a crown above the familiar uneven eyes.
  addCrystal('preview-ice-crown-center', head, 0.02, 4.0, 0.48, 1.08, 0.48, frost, -0.05);
  addCrystal('preview-ice-crown-left', head, -0.39, 3.84, 0.43, 0.78, 0.38, crystal, -0.28);
  addCrystal('preview-ice-crown-right', head, 0.42, 3.83, 0.47, 0.72, 0.37, crystal, 0.24);

  // Broad dorsal crystals continue from the shoulders into the tail instead of the old spikes.
  [
    { z: -0.02, y: 2.62, h: 0.94, w: 0.52 },
    { z: -0.61, y: 2.31, h: 0.94, w: 0.49 },
    { z: -1.1, y: 1.88, h: 0.76, w: 0.42 },
  ].forEach((point, i) => addCrystal(`preview-ice-dorsal-crystal-${i}`, body, 0, point.y, point.z, point.h, point.w, i === 1 ? frost : crystal, i === 0 ? -0.08 : 0.05));
  for (let i = 0; i < 3; i++) {
    const tail = scene.getTransformNodeByName(`dino-tail-segment-${i}`);
    if (!tail) continue;
    const tailRadius = 0.62 - i * 0.09, height = 0.72 - i * 0.08;
    addCrystal(`preview-ice-tail-crystal-${i}`, tail, 0, tailRadius + height * 0.4, -0.04,
      height, 0.36 - i * 0.05, i === 1 ? frost : crystal, i === 1 ? -0.1 : 0.06);
  }

  // Two large angular shoulder caps read as armor without hiding either eye.
  for (const side of [-1, 1]) {
    const plate = MeshBuilder.CreateSphere(`preview-ice-shoulder-plate-${side}`, { diameter: 1, segments: 7 }, scene);
    plate.parent = body; plate.position.set(side * 0.92, 1.86, 0.27); plate.scaling.set(0.47, 0.42, 0.63);
    plate.material = frost; plate.convertToFlatShadedMesh();
  }

  // Paired swept fins form a broad, dark-edged silhouette behind the dragon.
  const wingRim = makeMaterial(scene, 'preview-ice-wing-rim', '#285A8A', 0.22);
  const wingFace = makeMaterial(scene, 'preview-ice-wing-face', '#67C8E8', 0.18);
  const wingFacet = makeMaterial(scene, 'preview-ice-wing-facet', '#BCEFFC', 0.12);
  for (const side of [-1, 1] as const) {
    const outer: [number, number, number][] = [
      [side * 0.72, 1.55, -0.42], [side * 0.94, 2.3, -0.55], [side * 1.4, 2.72, -0.8],
      [side * 2.12, 3.05, -1.05], [side * 1.92, 2.1, -1.2], [side * 1.2, 1.42, -0.75],
      [side * 1.36, 2.2, -0.78],
    ];
    surfaceMesh(scene, `preview-ice-wing-rim-${side}`, outer, [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6], wingRim, body);
    const inner: [number, number, number][] = [
      [side * 0.84, 1.72, -0.31], [side * 1.04, 2.31, -0.42], [side * 1.43, 2.62, -0.66],
      [side * 1.95, 2.83, -0.85], [side * 1.75, 2.12, -1.04], [side * 1.22, 1.62, -0.6],
      [side * 1.39, 2.18, -0.77],
    ];
    surfaceMesh(scene, `preview-ice-wing-face-${side}`, inner, [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6], wingFace, body);
    surfaceMesh(scene, `preview-ice-wing-upper-facet-${side}`,
      [inner[1]!, inner[2]!, inner[6]!, [side * 1.62, 2.82, -0.63]], [0, 1, 2, 1, 3, 2], wingFacet, body);
    surfaceMesh(scene, `preview-ice-wing-lower-facet-${side}`,
      [inner[4]!, inner[5]!, inner[6]!, [side * 1.48, 1.84, -0.57]], [0, 1, 3, 1, 2, 3], frost, body);
  }

  // A single snowflake emblem sits on the belly, well below the eyes and muzzle.
  const badge = MeshBuilder.CreateCylinder('preview-ice-snowflake-badge', { diameter: 1.1, height: 0.075, tessellation: 12 }, scene);
  badge.parent = body; badge.position.set(0, 1.22, 1.39); badge.rotation.x = Math.PI / 2; badge.material = emblem;
  const snowCenter: [number, number, number] = [0, 1.22, 1.445];
  const arm = 0.36;
  for (let axis = 0; axis < 3; axis++) {
    const angle = axis * Math.PI / 3;
    const dx = Math.cos(angle) * arm, dy = Math.sin(angle) * arm;
    tube(scene, `preview-ice-snowflake-spoke-${axis}`, [[-dx, snowCenter[1] - dy, snowCenter[2]], [dx, snowCenter[1] + dy, snowCenter[2]]], 0.032, snow, body);
    for (const side of [-1, 1]) {
      const endX = side * dx, endY = snowCenter[1] + side * dy;
      for (const wing of [-1, 1]) {
        tube(scene, `preview-ice-snowflake-branch-${axis}-${side}-${wing}`,
          [[endX, endY, snowCenter[2]], [endX - wing * Math.sin(angle) * 0.09, endY - wing * Math.cos(angle) * 0.09, snowCenter[2]], [endX - wing * Math.sin(angle) * 0.16, endY - wing * Math.cos(angle) * 0.16, snowCenter[2]]],
          0.021, snow, body);
      }
    }
  }
}

export function applyPreviewSkinFeatures(scene: Scene, theme: SkinTheme) {
  for (const mesh of scene.meshes) {
    if (mesh.name === 'dino-back-spike' || mesh.name === 'dino-tail-spike') mesh.setEnabled(false);
  }
  if (theme === 'mandarin') mandarinFeatures(scene);
  else iceFeatures(scene);
}

export function applyMandarinPeelTexture(scene: Scene) {
  const material = scene.getMaterialByName('dino supplied green');
  if (!(material instanceof StandardMaterial)) return;
  const texture = new DynamicTexture('preview-mandarin-peel-texture', { width: 256, height: 256 }, scene, false);
  const context = texture.getContext();
  context.fillStyle = '#F28C28'; context.fillRect(0, 0, 256, 256);
  // Seeded, low-contrast pips suggest citrus peel without turning into noisy speckle.
  let seed = 2419;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x1_0000_0000; };
  for (let i = 0; i < 230; i++) {
    const x = random() * 256, y = random() * 256, radius = 0.8 + random() * 1.5;
    context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = i % 3 === 0 ? 'rgba(255,207,118,0.22)' : 'rgba(178,83,22,0.15)';
    context.fill();
  }
  texture.update(false);
  material.diffuseColor.set(1, 1, 1);
  material.diffuseTexture = texture;
}
