import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { QualitySettings } from '../look.ts';
import type { BiomeDefinition, BiomeHandle } from './types.ts';
import { JUNGLE_LOOK as look } from './jungle-look.ts';
import { buildJungleDetails } from './jungle-details.ts';

const tagged = (mesh: AbstractMesh, role: 'terrain' | 'decoration') => {
  mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'jungle', role };
  return mesh;
};

export function buildJungle(scene: Scene, course: CourseRuntime, quality: QualitySettings): BiomeHandle {
  const casters: AbstractMesh[] = [];
  const animated: { mesh: AbstractMesh; phase: number; tilt: number }[] = [];
  const mats = new Map<string, StandardMaterial>();
  const material = (color: string, twoSided = false) => {
    const key = `${color}${twoSided ? '/two-sided' : ''}`;
    let m = mats.get(key);
    if (!m) {
      m = new StandardMaterial(`jungle ${key}`, scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      m.backFaceCulling = !twoSided;
      m.twoSidedLighting = twoSided;
      mats.set(key, m);
    }
    return m;
  };
  const rand = (n: number) => {
    const a = Math.sin(n * 127.1 + 43.7) * 43758.5453;
    return a - Math.floor(a);
  };
  const center = (side: number, z: number) => course.center(z) + side * course.halfWidth(z);
  const layers = [
    { d: 0, y: 0.06 }, { d: 0.65, y: 0.28 }, { d: 1.4, y: 0.42 },
    { d: 1.55, y: 0.82 }, { d: 2.7, y: 0.9 }, { d: 2.85, y: 1.8 },
    { d: 3.05, y: 2.7 }, { d: 4.4, y: 2.82 }, { d: 4.55, y: 4.15 },
    { d: 5.7, y: 4.28 }, { d: 5.85, y: 5.65 }, { d: 8, y: 5.8 },
    { d: 14, y: 5.9 },
  ];
  const bankY = (distance: number) => {
    for (let i = 1; i < layers.length; i++) {
      if (distance <= layers[i].d) {
        const a = layers[i - 1], b = layers[i], t = (distance - a.d) / (b.d - a.d);
        return a.y + (b.y - a.y) * t;
      }
    }
    return 5.9;
  };

  // A continuous, stepped green bank; its geometry does not depend on quality.
  const terrainMaterial = material('#ffffff', true);
  for (const side of [-1, 1]) {
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const steps = Math.ceil((course.definition.length + 48) / 2);
    for (let row = 0; row <= steps; row++) {
      const z = -24 + row * 2;
      for (let col = 0; col < layers.length; col++) {
        const layer = layers[col];
        const wobble = Math.sin(z * 0.12 + side * 1.7) * (col > 2 ? 0.22 : 0.08);
        positions.push(center(side, z) + side * (layer.d + wobble), layer.y + Math.sin(z * 0.09 + col) * 0.06, z);
        const base = Color3.FromHexString(look.bankColors[Math.min(look.bankColors.length - 1, Math.floor(col / 2))]);
        const shade = 0.94 + 0.08 * rand(row * 19 + col * 43 + side * 137);
        colors.push(Math.min(1, base.r * shade), Math.min(1, base.g * shade), Math.min(1, base.b * shade), 1);
      }
      if (row) for (let col = 0; col < layers.length - 1; col++) {
        const a = (row - 1) * layers.length + col, b = row * layers.length + col;
        if (side > 0) indices.push(a, a + 1, b, a + 1, b + 1, b);
        else indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors;
    const bank = new Mesh('jungle bank terrain', scene); data.applyToMesh(bank);
    tagged(bank, 'terrain'); bank.material = terrainMaterial; bank.receiveShadows = true;
  }

  const place = (source: () => AbstractMesh, name: string, x: number, y: number, z: number,
    scale: number | [number, number, number], rotation = 0) => {
    const mesh = source(); mesh.name = name; mesh.position.set(x, y, z);
    if (typeof scale === 'number') mesh.scaling.setAll(scale); else mesh.scaling.set(...scale);
    mesh.rotation.y = rotation;
    tagged(mesh, 'decoration');
    return mesh;
  };
  const shared = (build: () => Mesh) => {
    let source: Mesh | undefined;
    return () => source ? source.createInstance(source.name) : (source = build());
  };
  const trunk = shared(() => {
    const mesh = MeshBuilder.CreateCylinder('broadleaf tree trunk', { height: 1, diameterTop: 0.3, diameterBottom: 0.58, tessellation: 7 }, scene);
    mesh.material = material('#624b35'); casters.push(mesh); return mesh;
  });
  const crownColors = ['#357443', '#43854b', '#55934e', '#286b40', '#70a34f'];
  const crowns = crownColors.map(color => shared(() => {
    const mesh = MeshBuilder.CreateSphere('broadleaf tree crown', { diameter: 1, segments: 6 }, scene);
    mesh.material = material(color); casters.push(mesh); return mesh;
  }));
  // Place broadleaf crowns in loose paired groves on the high outer shoulders.
  const treeCount = Math.ceil(course.definition.length / look.treeSpacing) * 2;
  for (let i = 0; i < treeCount; i++) {
    if (rand(i + 800) > quality.detailDensity) continue;
    const side = i % 2 ? 1 : -1;
    const z = 5 + Math.floor(i / 2) * look.treeSpacing + (rand(i + 12) - 0.5) * 7;
    const d = 4.9 + rand(i + 25) * 1.6, x = center(side, z) + side * d, y = bankY(d);
    const height = 3.2 + rand(i + 32) * 1.2, size = 2.4 + rand(i + 42) * 0.7;
    place(trunk, 'broadleaf tree trunk', x, y + height / 2, z, [0.8, height, 0.8], (rand(i + 2) - 0.5) * 0.18);
    const canopyCount = 3;
    for (let j = 0; j < canopyCount; j++) {
      const angle = j * Math.PI * 2 / canopyCount + rand(i + 52) * 0.6;
      const offset = size * 0.35;
      place(crowns[Math.floor(rand(i * 7 + j + 60) * crowns.length)], 'broadleaf tree crown',
        x + Math.cos(angle) * offset, y + height + (j === 1 ? 0.75 : 0.1), z + Math.sin(angle) * offset,
        [size, size * 0.78, size * 0.92]);
    }
  }

  const vineMaterial = material('#47783e');
  const vineSource = () => {
    const mesh = MeshBuilder.CreateCylinder('hanging liana', { height: 1, diameterTop: 0.055, diameterBottom: 0.09, tessellation: 5 }, scene);
    mesh.material = vineMaterial; return mesh;
  };
  const vineCount = Math.ceil(course.definition.length / look.lianaSpacing) * 2;
  for (let i = 0; i < vineCount; i++) {
    if (rand(i + 1700) > quality.detailDensity) continue;
    const side = i % 2 ? 1 : -1;
    const z = 2 + Math.floor(i / 2) * look.lianaSpacing + (rand(i + 72) - 0.5) * 4;
    const d = 3.25 + rand(i + 82) * 0.45;
    const x = center(side, z) + side * d, y = bankY(d) + 2.7 + rand(i + 92) * 1.1;
    const length = 1.4 + rand(i + 102) * 1.2;
    const vine = place(vineSource, 'hanging liana', x, y - length / 2, z, [1, length, 1], (rand(i + 112) - 0.5) * 0.5);
    animated.push({ mesh: vine, phase: rand(i + 122) * Math.PI * 2, tilt: (rand(i + 132) - 0.5) * 0.14 });
  }

  // Pads sit nearly flush with the water and stay at least a metre inside each bank edge.
  const padMaterial = material('#57a95c', true);
  const padSource = () => {
    const mesh = MeshBuilder.CreateDisc('jungle lily pad', { radius: 0.48, tessellation: 12 }, scene);
    mesh.rotation.x = -Math.PI / 2;
    mesh.material = padMaterial; return mesh;
  };
  const padCount = Math.ceil(course.definition.length / look.lilySpacing);
  for (let i = 0; i < padCount; i++) {
    if (rand(i + 2100) > quality.detailDensity) continue;
    const z = -4 + i * look.lilySpacing + rand(i + 2_200) * 3;
    const side = i % 2 ? 1 : -1;
    const x = center(side, z) - side * (0.95 + rand(i + 2_300) * 2.8);
    const mesh = place(padSource, 'jungle lily pad', x, 0.075, z,
      [0.72 + rand(i + 2_400) * 0.58, 1, 0.9 + rand(i + 2_500) * 0.55], rand(i + 2_600) * Math.PI);
    mesh.position.y = 0.075;
  }

  casters.push(...buildJungleDetails(scene, course, quality, bankY, rand));

  return {
    casters,
    update(time) {
      for (const { mesh, phase, tilt } of animated) {
        mesh.rotation.x = tilt + Math.sin(time * 1.4 + phase) * 0.035;
        mesh.rotation.z = Math.sin(time * 1.1 + phase) * 0.025;
      }
    },
  };
}

export const JUNGLE_BIOME: BiomeDefinition = { id: 'jungle', look, build: buildJungle };
