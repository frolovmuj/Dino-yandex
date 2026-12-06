import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime, PendulumHazard } from '../../levels/types.ts';

const cache = new WeakMap<Scene, Map<string, StandardMaterial>>();

export const HANGING_LOG_SUPPORT_Z_OFFSET = 1.7;
const BRACKET_CLEARANCE_ABOVE_RIG = 0.38;

/** Static winter tree that spans the river and anchors a hanging-log suspension. */
export function createHangingLogSupport(scene: Scene, course: CourseRuntime, pendulum: PendulumHazard, pendulumIndex: number) {
  let materials = cache.get(scene);
  if (!materials) { materials = new Map(); cache.set(scene, materials); }
  const material = (name: string, hex: number) => {
    let value = materials!.get(name);
    if (!value) {
      value = new StandardMaterial(`winter support ${name}`, scene);
      value.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
      value.specularColor = new Color3(0.08, 0.08, 0.08);
      materials!.set(name, value);
    }
    return value;
  };
  const bark = material('bark', 0x594637), barkLight = material('bark ridges', 0x806447);
  const snow = material('snow', 0xf1f6fa), iron = material('dark iron', 0x37434b), rope = material('rope', 0x9b7650);
  const root = new TransformNode('winter-hanging-log-support', scene);
  const treeZ = pendulum.z + HANGING_LOG_SUPPORT_Z_OFFSET;
  root.position.set(pendulum.x, 0, treeZ);
  const tagged = (mesh: AbstractMesh, part: string) => {
    mesh.metadata = { biomeId: 'winter', role: 'decoration', pendulumIndex, support: 'hanging-log', part, physical: false };
    mesh.isPickable = false; mesh.receiveShadows = true;
    return mesh;
  };
  const tube = (name: string, points: { x: number; y: number; z: number }[], radius: number, mat: StandardMaterial, part: string, tessellation = 10) => {
    const mesh = MeshBuilder.CreateTube(name, { path: points.map(p => new Vector3(p.x, p.y, p.z)), radius, tessellation, cap: Mesh.NO_CAP }, scene);
    mesh.parent = root; mesh.material = mat; return tagged(mesh, part);
  };
  const leftEdge = course.waterEdge(-1, treeZ), rightEdge = course.waterEdge(1, treeZ);
  root.metadata = { biomeId: 'winter', role: 'decoration', pendulumIndex, support: 'hanging-log', physical: false,
    bankAnchors: [leftEdge - 1.15, rightEdge + 1.15] };
  const rigY = pendulum.halfLength + 1.55;
  // The arched trunk rises from dry ground beyond one bank, crosses the high suspension,
  // then descends onto the opposite bank. Its broad feet visibly carry the load.
  const left = leftEdge - pendulum.x - 1.8, right = rightEdge - pendulum.x + 1.8;
  const attachmentT = Math.max(0.08, Math.min(0.92, -left / (right - left)));
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, x = left + (right - left) * t;
    const arch = t <= attachmentT
      ? Math.sin((t / attachmentT) * Math.PI / 2)
      : Math.sin(((1 - t) / (1 - attachmentT)) * Math.PI / 2);
    return { x, y: 0.38 + (rigY - 0.38) * arch, z: 0.1 * Math.sin(t * Math.PI * 2) };
  });
  tube('winter-support-trunk', points, 0.48, bark, 'trunk', 12);
  const snowPath = points.map(p => ({ x: p.x, y: p.y + 0.34, z: p.z }));
  tube('winter-support-trunk-snow', snowPath, 0.19, snow, 'snow', 10);
  // A pair of subtle bark ridges keeps the trunk organic without building a solid wall.
  for (const zOffset of [-0.29, 0.29]) tube('winter-support-bark-ridge', points.map(p => ({ x: p.x, y: p.y + 0.05, z: p.z + zOffset })), 0.055, barkLight, 'bark-ridge', 6);

  // Massive root flares reach out over dry ground at both banks.
  for (const side of [-1, 1] as const) {
    const edge = side < 0 ? leftEdge - pendulum.x : rightEdge - pendulum.x;
    const endX = side < 0 ? left : right;
    const anchorX = side < 0 ? edge - 1.15 : edge + 1.15;
    const endY = points[side < 0 ? 0 : points.length - 1]!.y;
    for (const spread of [-0.72, 0, 0.72]) {
      const p = [
        { x: endX + side * 0.28, y: endY + 0.02, z: spread * 0.24 },
        { x: (endX + anchorX) / 2, y: 0.35, z: spread * 0.72 },
        { x: anchorX, y: 0.12, z: spread },
      ];
      tube('winter-support-root', p, spread === 0 ? 0.31 : 0.17, bark, 'root', 8);
      tube('winter-support-root-snow', p.map(v => ({ x: v.x, y: v.y + 0.15, z: v.z })), spread === 0 ? 0.105 : 0.065, snow, 'root-snow', 7);
    }
  }
  // Sparse short limbs and snow caps, kept near the landward ends so the hazard stays clear.
  for (const side of [-1, 1] as const) {
    const t = side < 0 ? 0.12 : 0.88, trunk = points[Math.round(t * 12)]!;
    const branch = [
      { x: trunk.x, y: trunk.y, z: trunk.z },
      { x: trunk.x + side * 0.65, y: trunk.y + 0.45, z: trunk.z + side * 0.18 },
      { x: trunk.x + side * 1.15, y: trunk.y + 0.72, z: trunk.z + side * 0.24 },
    ];
    tube('winter-support-limb', branch, 0.16, barkLight, 'limb', 8);
    tube('winter-support-limb-snow', branch.map(p => ({ x: p.x, y: p.y + 0.13, z: p.z })), 0.085, snow, 'limb-snow', 7);
  }
  // A rigid cantilever reaches back from the set-back tree to the stationary rig.
  // Its top beam stays above the complete swing envelope; diagonal braces carry the load.
  const bracketY = rigY + BRACKET_CLEARANCE_ABOVE_RIG;
  tube('winter-support-bracket', [
    { x: 0, y: bracketY, z: 0 }, { x: 0, y: bracketY, z: -HANGING_LOG_SUPPORT_Z_OFFSET },
  ], 0.19, barkLight, 'bracket', 10);
  tube('winter-support-bracket-brace', [
    { x: 0, y: rigY + 0.04, z: -0.22 }, { x: 0, y: bracketY, z: -HANGING_LOG_SUPPORT_Z_OFFSET * 0.68 },
  ], 0.115, bark, 'bracket-brace', 8);
  tube('winter-support-bracket-snow', [
    { x: 0, y: bracketY + 0.15, z: 0 }, { x: 0, y: bracketY + 0.15, z: -HANGING_LOG_SUPPORT_Z_OFFSET },
  ], 0.07, snow, 'bracket-snow', 8);
  // The iron clamp visibly grips the tree; the ring at the other end is the fixed rope anchor.
  const collar = MeshBuilder.CreateTorus('winter-support-cinch', { diameter: 1.16, thickness: 0.105, tessellation: 24 }, scene);
  collar.parent = root; collar.position.set(0, rigY, 0); collar.rotation.y = Math.PI / 2; collar.material = iron; tagged(collar, 'attachment-cinch');
  const wrap = MeshBuilder.CreateTorus('winter-support-rope-wrap', { diameter: 1.04, thickness: 0.065, tessellation: 20 }, scene);
  wrap.parent = root; wrap.position.set(0, rigY + 0.03, 0); wrap.rotation.y = Math.PI / 2; wrap.material = rope; tagged(wrap, 'attachment-wrap');
  const hanger = MeshBuilder.CreateTorus('winter-support-hanger-ring', { diameter: 0.42, thickness: 0.07, tessellation: 20 }, scene);
  hanger.parent = root; hanger.position.set(0, rigY, -HANGING_LOG_SUPPORT_Z_OFFSET); hanger.rotation.x = Math.PI / 2; hanger.material = iron; tagged(hanger, 'attachment-ring');
  return { root, attachment: new Vector3(pendulum.x, rigY, pendulum.z) };
}
