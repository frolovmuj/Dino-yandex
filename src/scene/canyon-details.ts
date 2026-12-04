import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Scene } from '@babylonjs/core/scene.js';

type Point = [number, number, number];
type BankPoint = (z: number) => { x: number; y: number };

function facetedSurface(name: string, scene: Scene) {
  const positions: number[] = [], colors: number[] = [];
  return {
    triangle(a: Point, b: Point, c: Point, color: Color3, shade = 1) {
      positions.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) colors.push(color.r * shade, color.g * shade, color.b * shade, 1);
    },
    mesh(material: StandardMaterial) {
      const indices = Array.from({ length: positions.length / 3 }, (_, i) => i);
      const normals: number[] = [];
      VertexData.ComputeNormals(positions, indices, normals);
      const data = new VertexData();
      data.positions = positions;
      data.indices = indices;
      data.normals = normals;
      data.colors = colors;
      const mesh = new Mesh(name, scene);
      data.applyToMesh(mesh);
      mesh.material = material;
      mesh.receiveShadows = true;
      return mesh;
    },
  };
}

function stoneMaterial(name: string, scene: Scene) {
  const existing = scene.getMaterialByName(name);
  if (existing instanceof StandardMaterial) return existing;
  const material = new StandardMaterial(name, scene);
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  material.twoSidedLighting = true;
  return material;
}

function smoothstep(start: number, end: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export type OutcropProfile = {
  start: number;
  end: number;
  height: number;
  peak: number;
  notch: number;
  ledge: number;
};

export function createOutcrop(
  scene: Scene,
  profile: OutcropProfile,
  rng: (seed: number) => number,
  bankPoint: BankPoint,
  plateauPoint: BankPoint,
  plateauColor: (x: number, z: number) => Color3,
  outcropColors: readonly string[],
) {
  const roofProfile = [0, 0.12, 0.3, 0.52, 0.74, 1];
  const faceProfile = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.87, 1];
  const { start, end, height, peak, notch, ledge } = profile;
  const sections = [0, 0.13, 0.23, 0.3, 0.37, 0.5, 0.6, 0.69, 0.76, 0.81, 0.9, 1, peak, notch, ledge]
    .sort((a, b) => a - b).filter((t, i, sorted) => i === 0 || t - sorted[i - 1] > 0.015);
  const rows = sections.map((section, i) => {
    const z = start + section * (end - start);
    const envelope = smoothstep(0, peak, section) * (1 - smoothstep(peak, 1, section));
    const bank = bankPoint(z), land = plateauPoint(z);
    const cut = Math.max(0, 1 - Math.abs(section - notch) / 0.11) * height * 0.4;
    const step = height * 0.35 * smoothstep(ledge - 0.035, ledge, section);
    const crest = bank.y + envelope ** 0.55 * (height - cut - step);
    const side = Math.sign(land.x - bank.x);
    const foot = bank.x - side * envelope * (0.8 + rng(z + 310) * 0.35);
    const lean = 0.65 * envelope;
    const roof = roofProfile.map((f, j): Point => [
      foot - side * lean + (land.x - foot + side * lean) * f,
      crest + (land.y - crest) * smoothstep(0, 1, f ** 0.8) + (rng(i * 17 + j) - 0.5) * f * (1 - f) * envelope,
      z,
    ]);
    const face = faceProfile.map((t, j): Point => j === faceProfile.length - 1 ? roof[0] : [
      foot - side * lean * t ** 1.6 + (rng(i * 5 + j + 40) - 0.5) * envelope * t * 0.65,
      bank.y - 0.25 + (crest - bank.y + 0.25) * t,
      z,
    ]);
    return { roof, face };
  });

  const strata = outcropColors.map(c => Color3.FromHexString(c));
  const outcrop = facetedSurface('bank outcrop', scene);
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1], current = rows[i];
    for (let j = 1; j < roofProfile.length; j++) {
      const a = previous.roof[j - 1], b = previous.roof[j], c = current.roof[j - 1], d = current.roof[j];
      const color = Color3.Lerp(strata[1], plateauColor(b[0], b[2]), roofProfile[j]);
      outcrop.triangle(a, b, c, color, 0.94 + rng(i * 11 + j) * 0.12);
      outcrop.triangle(b, d, c, color, 0.94 + rng(i * 13 + j) * 0.12);
    }
    for (let j = 1; j < faceProfile.length; j++) {
      const a = previous.face[j - 1], b = previous.face[j], c = current.face[j - 1], d = current.face[j];
      const layer = (j - 1) % strata.length;
      outcrop.triangle(a, c, b, strata[layer], 0.93 + rng(i * 19 + j) * 0.14);
      outcrop.triangle(b, c, d, strata[layer], 0.93 + rng(i * 23 + j) * 0.14);
    }
  }
  return outcrop.mesh(stoneMaterial('outcrop strata', scene));
}

export function createCoralBarrier(
  scene: Scene,
  x: number,
  z: number,
  halfLength: number,
  rng: (seed: number) => number,
  material: (color: string) => StandardMaterial,
  casters: AbstractMesh[],
) {
  const root = new TransformNode('rotating coral hazard', scene);
  root.position.set(x, 0.65, z);
  const coral = stoneMaterial('faceted coral', scene);
  const beam = facetedSurface('coral beam', scene);
  const profile = [[-0.28, -0.18], [-0.28, 0.18], [-0.16, 0.31], [0.16, 0.31],
    [0.28, 0.18], [0.28, -0.18], [0.16, -0.31], [-0.16, -0.31]];
  const segments = 12;
  const rings = Array.from({ length: segments + 1 }, (_, i) => {
    const size = i === 0 || i === segments ? 0.82 : 1;
    return profile.map(([depth, height], j): Point => [
      halfLength * (2 * i / segments - 1),
      height * size + (rng(i * 9 + j) - 0.5) * (j === 2 || j === 3 ? 0.11 : 0.035),
      depth * size,
    ]);
  });
  const bodyColors = ['#b45f4b', '#d08266', '#8f4a3b', '#a9563f'].map(c => Color3.FromHexString(c));
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < profile.length; j++) {
      const next = (j + 1) % profile.length;
      const color = bodyColors[j >= 5 ? 2 : rng(i * 13 + j * 7) > 0.79 ? 1 : 0];
      const shade = 0.92 + rng(i * 15 + j) * 0.16;
      beam.triangle(rings[i][j], rings[i][next], rings[i + 1][j], color, shade);
      beam.triangle(rings[i][next], rings[i + 1][next], rings[i + 1][j], color, shade);
    }
  }
  for (const i of [0, segments]) {
    const ring = rings[i], center: Point = [ring[0][0], 0, 0];
    for (let j = 0; j < profile.length; j++) beam.triangle(center, ring[j], ring[(j + 1) % profile.length], bodyColors[3]);
  }
  const body = beam.mesh(coral);
  body.parent = root;
  casters.push(body);

  const spikes = facetedSurface('side-facing coral spikes', scene);
  const spikeColors = ['#e2c298', '#f3ddbb'].map(c => Color3.FromHexString(c));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const seed = i + (side > 0 ? 30 : 0);
      const center = (i - 4.5) * halfLength * 0.18;
      const width = 0.14 + rng(seed + 17) * 0.065;
      const length = 0.27 + rng(seed + 40) * 0.13;
      const base = side * 0.265;
      const corners: Point[] = [[center - width, 0.01, base], [center + width, 0.01, base],
        [center + width, 0.17, base], [center - width, 0.17, base]];
      const tip: Point = [center, 0.09, side * (0.265 + length)];
      for (let j = 0; j < corners.length; j++) spikes.triangle(corners[j], corners[(j + 1) % corners.length], tip, spikeColors[j % 2]);
    }
  }
  const teeth = spikes.mesh(coral);
  teeth.parent = root;
  casters.push(teeth);

  const reef = MeshBuilder.CreateIcoSphere('reef base', { radius: 0.5, subdivisions: 1, flat: true }, scene);
  reef.position.set(x, 0.01, z);
  reef.scaling.set(1.35, 0.5, 1.35);
  reef.material = material('#8f4a3b');
  const support = MeshBuilder.CreateCylinder('coral support', { diameterTop: 0.5, diameterBottom: 0.78, height: 1.05, tessellation: 7 }, scene);
  support.position.set(x, 0.37, z);
  support.material = material('#7d3f33');
  const cap = MeshBuilder.CreateCylinder('coral pivot cap', { diameterTop: 0.55, diameterBottom: 0.88, height: 0.15, tessellation: 8 }, scene);
  cap.parent = root;
  cap.position.y = 0.36;
  cap.material = material('#a9563f');
  casters.push(reef, support, cap);
  return root;
}
