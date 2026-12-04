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
import { WINTER_LOOK as look } from './winter-look.ts';
import { buildWinterDetails } from './winter-details.ts';

const tagged = (mesh: AbstractMesh, role: 'terrain' | 'decoration') => {
  mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'winter', role };
  return mesh;
};

export function buildWinter(scene: Scene, course: CourseRuntime, quality: QualitySettings): BiomeHandle {
  const casters: AbstractMesh[] = [];
  const materials = new Map<string, StandardMaterial>();
  const material = (color: string, twoSided = false) => {
    const key = `${color}${twoSided ? '/two-sided' : ''}`;
    let existing = materials.get(key);
    if (!existing) {
      existing = new StandardMaterial(`winter ${key}`, scene);
      existing.diffuseColor = Color3.FromHexString(color);
      existing.specularColor = Color3.Black();
      existing.backFaceCulling = !twoSided;
      existing.twoSidedLighting = twoSided;
      materials.set(key, existing);
    }
    return existing;
  };
  const rand = (n: number) => {
    const a = Math.sin(n * 127.1 + 43.7) * 43758.5453;
    return a - Math.floor(a);
  };
  const edge = (side: number, z: number) => course.center(z) + side * course.halfWidth(z);

  // Rounded, wind-swept banks begin just outside the playable water edge.
  const profile = [
    { d: 0.3, y: 0.06 }, { d: 0.8, y: 0.18 }, { d: 1.5, y: 0.2 },
    { d: 1.8, y: 0.52 }, { d: 3.3, y: 0.58 }, { d: 3.55, y: 0.96 },
    { d: 5.6, y: 1.05 }, { d: 5.85, y: 1.55 }, { d: 8.8, y: 1.68 },
    { d: 9.1, y: 2.28 }, { d: 13, y: 2.4 }, { d: 20, y: 2.85 }, { d: 34, y: 3.4 },
  ];
  const bankMat = material('#ffffff', true);
  for (const side of [-1, 1]) {
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const rows = Math.ceil((course.definition.length + 44) / 2);
    for (let row = 0; row <= rows; row++) {
      const z = -22 + row * 2;
      for (let col = 0; col < profile.length; col++) {
        const band = profile[col];
        const wobble = Math.sin(z * 0.105 + side * 1.3) * (col < 3 ? 0.09 : 0.3);
        const x = edge(side, z) + side * (band.d + wobble);
        const y = band.y + Math.sin(z * 0.075 + col * 0.8) * 0.055;
        positions.push(x, y, z);
        const base = Color3.FromHexString(look.snowColors[col < 3 ? 0 : col < 5 ? 1 : col < 7 ? 2 : col < 10 ? 3 : 4]);
        const shade = 0.93 + rand(row * 31 + col * 17 + side * 223) * 0.12;
        colors.push(Math.min(1, base.r * shade), Math.min(1, base.g * shade), Math.min(1, base.b * shade), 1);
      }
      if (row > 0) for (let col = 0; col < profile.length - 1; col++) {
        const a = (row - 1) * profile.length + col, b = row * profile.length + col;
        if (side > 0) indices.push(a, a + 1, b, a + 1, b + 1, b);
        else indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors;
    const bank = new Mesh('winter snow bank terrain', scene);
    data.applyToMesh(bank);
    tagged(bank, 'terrain'); bank.material = bankMat; bank.receiveShadows = true;
  }

  const place = (make: () => AbstractMesh, name: string, x: number, y: number, z: number,
    scale: number | [number, number, number], rotation = 0) => {
    const mesh = make(); mesh.name = name; mesh.position.set(x, y, z);
    if (typeof scale === 'number') mesh.scaling.setAll(scale); else mesh.scaling.set(...scale);
    mesh.rotation.y = rotation; tagged(mesh, 'decoration');
    return mesh;
  };
  const firPalette = ['#173747', '#1d4351', '#244f5b', '#294957'];
  const firMaterial = firPalette.map(color => material(color));
  const snowMaterial = material('#edf5fa');
  const trunkMaterial = material('#554f4b');
  const tree = (x: number, y: number, z: number, scale: number, seed: number) => {
    const height = 4.2 + rand(seed) * 1.6;
    const trunk = MeshBuilder.CreateCylinder('winter fir trunk', { height, diameterTop: 0.13, diameterBottom: 0.34, tessellation: 6 }, scene);
    trunk.material = trunkMaterial; casters.push(trunk);
    place(() => trunk, 'winter fir trunk', x, y + height * scale / 2, z, [scale, scale, scale], rand(seed + 1) * 0.4);
    for (let tier = 0; tier < 3; tier++) {
      const centerY = y + height * (0.38 + tier * 0.2) * scale;
      const coneHeight = height * (0.49 - tier * 0.035), radius = height * (0.32 - tier * 0.055);
      const foliage = MeshBuilder.CreateCylinder('winter fir boughs', {
        height: coneHeight, diameterTop: 0.03, diameterBottom: radius * 2, tessellation: 7,
      }, scene);
      foliage.material = firMaterial[Math.floor(rand(seed + tier * 7 + 2) * firMaterial.length)]; casters.push(foliage);
      place(() => foliage, 'winter fir boughs', x, centerY, z, [scale, scale, scale], rand(seed + tier + 4) * 0.25);
      const cap = MeshBuilder.CreateCylinder('winter fir snow', {
        height: coneHeight * 0.14, diameterTop: 0.02, diameterBottom: radius * 0.34, tessellation: 7,
      }, scene);
      cap.material = snowMaterial;
      place(() => cap, 'winter fir snow', x, centerY + coneHeight * 0.43 * scale, z, [scale, scale, scale], rand(seed + tier + 10) * 0.2);
    }
  };

  // Small clusters sit high on each shoulder, with irregular spacing and clear sightlines to the channel.
  const groveCount = Math.ceil(course.definition.length / look.treeSpacing) * 2;
  for (let grove = 0; grove < groveCount; grove++) {
    if (rand(grove + 801) > quality.detailDensity) continue;
    const side = grove % 2 ? 1 : -1;
    const zc = 7 + Math.floor(grove / 2) * look.treeSpacing + (rand(grove + 12) - 0.5) * 9;
    const count = 3 + Math.floor(rand(grove + 27) * 3);
    for (let i = 0; i < count; i++) {
      const seed = grove * 31 + i * 13 + 100;
      const z = zc + (i - (count - 1) / 2) * 2.9 + (rand(seed) - 0.5) * 1.5;
      const distance = 7.1 + rand(seed + 1) * 2.3;
      const y = distance < 8.8 ? 1.65 : 1.82;
      tree(edge(side, z) + side * distance, y, z, 0.8 + rand(seed + 2) * 0.35, seed);
    }
  }

  // Low snow mounds decorate the bank above the shoreline; none extend over the water plane.
  for (let i = 0; i < course.definition.length * 0.22; i++) {
    if (rand(i + 2600) > quality.detailDensity) continue;
    const z = -6 + rand(i + 2601) * (course.definition.length + 18);
    const side = i % 2 ? 1 : -1;
    const radius = 0.42 + rand(i + 2603) * 0.55;
    const distance = radius * 1.8 + 0.55 + rand(i + 2602) * 0.9;
    const drift = MeshBuilder.CreateSphere('snow drift', { diameter: 1, segments: 6 }, scene);
    drift.material = snowMaterial;
    const mound = place(() => drift, 'snow drift', edge(side, z) + side * distance, 0.22 + radius * 0.22, z,
      [radius * 1.8, radius * 0.55, radius * 1.3], rand(i + 2604) * Math.PI);
    casters.push(mound);
  }

  // Scattered blue-gray stone faces break up the white slope without reaching the river.
  for (let i = 0; i < course.definition.length / 19 * quality.detailDensity; i++) {
    const z = 4 + i * 19 + rand(i + 3000) * 7;
    const side = i % 2 ? 1 : -1, distance = 3.2 + rand(i + 3001) * 2.4;
    const stone = MeshBuilder.CreateIcoSphere('winter stone', { radius: 0.5, subdivisions: 1, flat: true }, scene);
    stone.material = material(i % 2 ? '#8b9eac' : '#738a9a'); casters.push(stone);
    place(() => stone, 'winter stone', edge(side, z) + side * distance, 0.32, z,
      [1.1 + rand(i + 3002) * 0.9, 0.65 + rand(i + 3003) * 0.6, 0.8 + rand(i + 3004) * 0.8], rand(i + 3005) * Math.PI);
  }

  const details = buildWinterDetails(scene, course, quality);
  casters.push(...details.casters);

  return { casters, update(time, courseZ) { details.update(time, courseZ); } };
}

export const WINTER_BIOME: BiomeDefinition = { id: 'winter', look, build: buildWinter };
