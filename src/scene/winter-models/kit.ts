import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
export type XYZ = [number, number, number];
export function modelKit(scene: Scene, name: string) {
  const root = new TransformNode(name, scene);
  const materials: StandardMaterial[] = [];
  const mat = (label: string, hex: string) => {
    const m = new StandardMaterial(`${name}-${label}`, scene);
    m.diffuseColor = Color3.FromHexString(hex); m.specularColor.setAll(0.18);
    materials.push(m); return m;
  };
  const ice = mat('ice', '#68bed5'), deep = mat('deep-ice', '#2785a6');
  const snow = mat('snow', '#effaff'), wood = mat('wood', '#79513b');
  const cut = mat('cut-wood', '#b98959'), iron = mat('iron', '#344b60');
  const warning = mat('warning', '#ffbc65');
  ice.specularPower = 64; ice.specularColor.set(0.55, 0.7, 0.8);
  const attach = (mesh: Mesh, material: StandardMaterial, p: XYZ, parent = root) => {
    mesh.parent = parent; mesh.position.set(...p); mesh.material = material;
    mesh.receiveShadows = true;
    mesh.metadata = { model: name, role: 'preview', physical: false };
    return mesh;
  };
  const node = (label: string, parent = root) => {
    const n = new TransformNode(`${name}-${label}`, scene); n.parent = parent; return n;
  };
  const box = (label: string, p: XYZ, size: XYZ, material = ice, parent = root) =>
    attach(MeshBuilder.CreateBox(`${name}-${label}`, { width: size[0], height: size[1], depth: size[2] }, scene), material, p, parent);
  const cone = (label: string, p: XYZ, radius: number, height: number, material = ice, parent = root) =>
    attach(MeshBuilder.CreateCylinder(`${name}-${label}`, { diameterTop: 0, diameterBottom: radius * 2, height, tessellation: 6 }, scene), material, p, parent);
  const cylinder = (label: string, p: XYZ, radius: number, height: number, material = iron, parent = root) =>
    attach(MeshBuilder.CreateCylinder(`${name}-${label}`, { diameter: radius * 2, height, tessellation: 12 }, scene), material, p, parent);
  const line = (label: string, points: XYZ[], radius = 0.025, material = deep, parent = root) =>
    attach(MeshBuilder.CreateTube(`${name}-${label}`, { path: points.map(p => new Vector3(...p)), radius, tessellation: 5 }, scene), material, [0, 0, 0], parent);
  // Irregular convex, faceted prism; same outline can later drive a collider.
  const slab = (label: string, outline: readonly (readonly [number, number])[], height: number,
    material = ice, parent = root, taper = 0.86) => {
    const positions: number[] = [], indices: number[] = [];
    for (const y of [0, height]) for (const [x, z] of outline) positions.push(x * (y ? taper : 1), y, z * (y ? taper : 1));
    const n = outline.length;
    for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1, n, n + i + 1, n + i);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(i, n + i, j, j, n + i, n + j); }
    const normals: number[] = []; VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData(); data.positions = positions; data.indices = indices; data.normals = normals;
    const mesh = new Mesh(`${name}-${label}`, scene); data.applyToMesh(mesh); mesh.convertToFlatShadedMesh();
    return attach(mesh, material, [0, 0, 0], parent);
  };
  return { root, mat, ice, deep, snow, wood, cut, iron, warning, node, box, cone, cylinder, line, slab,
    dispose() { root.dispose(false); materials.forEach(m => m.dispose()); } };
}
export type WinterModel = { root: TransformNode; update(time: number): void; dispose(): void };
