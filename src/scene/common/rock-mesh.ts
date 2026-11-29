import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';

type RockPlace = (x: number, y: number, z: number, scaling: [number, number, number], rotation: number) => AbstractMesh;
const placements = new WeakMap<Scene, Map<StandardMaterial, RockPlace>>();

export function createRiverRock(scene: Scene, material: StandardMaterial): Mesh {
  const mesh = MeshBuilder.CreateIcoSphere('river rock', { radius: 0.5, subdivisions: 2, flat: true }, scene);
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const colors: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const a = Math.sin(positions[i] * 12.9898 + positions[i + 1] * 78.233 + positions[i + 2] * 37.719) * 43758.5453;
    const hash = a - Math.floor(a) - 0.5;
    const d = 1 + hash * 0.7;
    positions[i] *= d; positions[i + 2] *= d; positions[i + 1] = Math.max(positions[i + 1] * d, -0.16);
    const t = Math.min(1, Math.max(0, (positions[i + 1] + 0.2) / 0.6)), value = 0.68 + 0.32 * t;
    colors.push(value, value, value * 1.02, 1);
  }
  let radius = 0;
  for (let i = 0; i < positions.length; i += 3) radius = Math.max(radius, Math.hypot(positions[i], positions[i + 2]));
  for (let i = 0; i < positions.length; i += 3) { positions[i] *= 0.5 / radius; positions[i + 2] *= 0.5 / radius; }
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions, true); mesh.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
  const normals: number[] = []; VertexData.ComputeNormals(positions, mesh.getIndices()!, normals); mesh.updateVerticesData(VertexBuffer.NormalKind, normals);
  mesh.material = material;
  return mesh;
}

export function createRiverRockPlace(scene: Scene, material: StandardMaterial, onSource: (mesh: Mesh) => void): RockPlace {
  let byMaterial = placements.get(scene);
  if (!byMaterial) { byMaterial = new Map(); placements.set(scene, byMaterial); }
  const existing = byMaterial.get(material);
  if (existing) return existing;
  let source: Mesh | undefined;
  const place: RockPlace = (x, y, z, scaling, rotation) => {
    const mesh = source ? source.createInstance('i') : (source = createRiverRock(scene, material));
    if (mesh === source && !mesh.metadata?.role) onSource(mesh);
    mesh.position.set(x, y, z); mesh.scaling.set(...scaling); mesh.rotation.y = rotation; mesh.freezeWorldMatrix();
    return mesh;
  };
  byMaterial.set(material, place);
  return place;
}
