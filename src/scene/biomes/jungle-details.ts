import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { QualitySettings } from '../look.ts';

type Point = [number, number, number];

// Each complete plant/prop is one vertex-coloured source shared by its instances.
// This keeps the denser banks inexpensive without loading external assets.
export function buildJungleDetails(scene: Scene, course: CourseRuntime, quality: QualitySettings,
  bankY: (distance: number) => number, rand: (seed: number) => number): AbstractMesh[] {
  const casters: AbstractMesh[] = [];
  const mat = new StandardMaterial('jungle detail colours', scene);
  mat.diffuseColor = Color3.White(); mat.specularColor = Color3.Black();
  mat.backFaceCulling = false; mat.twoSidedLighting = true;

  const model = (name: string, build: (triangle: (a: Point, b: Point, c: Point, color: string) => void,
    branch: (a: Point, b: Point, radius: number, color: string, top?: number) => void,
    leaf: (base: Point, angle: number, length: number, width: number, rise: number, color: string) => void) => void,
    shadow = true) => {
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const triangle = (a: Point, b: Point, c: Point, color: string) => {
      const index = positions.length / 3, tint = Color3.FromHexString(color);
      positions.push(...a, ...b, ...c); indices.push(index, index + 1, index + 2);
      for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b, 1);
    };
    const branch = (a: Point, b: Point, radius: number, color: string, top = radius * 0.7) => {
      const start = Vector3.FromArray(a), end = Vector3.FromArray(b), axis = end.subtract(start).normalize();
      const u = Vector3.Cross(axis, Math.abs(axis.y) < 0.9 ? Vector3.Up() : Vector3.Right()).normalize();
      const v = Vector3.Cross(axis, u);
      const ring = (origin: Vector3, radius: number, angle: number): Point =>
        origin.add(u.scale(Math.cos(angle) * radius)).add(v.scale(Math.sin(angle) * radius)).asArray() as Point;
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7, next = (i + 1) * Math.PI * 2 / 7;
        const p = ring(start, radius, angle), q = ring(start, radius, next);
        const r = ring(end, top, angle), s = ring(end, top, next);
        triangle(p, q, r, color); triangle(q, s, r, color);
        triangle(b, r, s, '#bc996b'); triangle(a, q, p, color);
      }
    };
    const leaf = (base: Point, angle: number, length: number, width: number, rise: number, color: string) => {
      const point = (t: number, spread: number, fold = 0): Point => [
        base[0] + Math.cos(angle) * length * t - Math.sin(angle) * spread,
        base[1] + Math.sin(t * Math.PI * 0.85) * rise - t * t * length * 0.22 + fold,
        base[2] + Math.sin(angle) * length * t + Math.cos(angle) * spread,
      ];
      for (let j = 0; j < 4; j++) {
        const t = j / 4, next = (j + 1) / 4;
        const w = Math.sin(t * Math.PI) * width, nw = Math.sin(next * Math.PI) * width;
        const a = point(t, 0, 0.07), b = point(next, 0, 0.07);
        triangle(a, point(t, -w), b, color); triangle(point(t, -w), point(next, -nw), b, color);
        triangle(a, b, point(t, w), '#72ad45'); triangle(point(t, w), b, point(next, nw), '#72ad45');
      }
    };
    build(triangle, branch, leaf);
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const data = new VertexData();
    data.positions = positions; data.indices = indices; data.normals = normals; data.colors = colors;
    let source: Mesh | undefined;
    return (side: number, z: number, distance: number, scale: number, rotation: number) => {
      let mesh: AbstractMesh;
      if (!source) {
        source = new Mesh(name, scene); data.applyToMesh(source); source.material = mat;
        source.receiveShadows = true; source.isPickable = false;
        if (shadow) casters.push(source);
        mesh = source;
      } else mesh = source.createInstance(name);
      const wobble = Math.sin(z * 0.12 + side * 1.7) * (distance > 1.4 ? 0.22 : 0.08);
      mesh.position.set(course.center(z) + side * (course.halfWidth(z) + distance + wobble), bankY(distance) - 0.08, z);
      mesh.scaling.setAll(scale); mesh.rotation.y = rotation; mesh.isPickable = false;
      mesh.metadata = { biomeId: 'jungle', role: 'decoration' };
      return mesh;
    };
  };

  const palm = model('jungle feather palm', (_, branch, leaf) => {
    for (let j = 0; j < 6; j++) {
      const t = j / 6, next = (j + 1) / 6;
      branch([t * t * 0.7, t * 4.2, 0], [next * next * 0.7, next * 4.2, 0], 0.2 - t * 0.09,
        j % 2 ? '#8c7150' : '#6f583e');
    }
    for (let j = 0; j < 9; j++) {
      const angle = j * Math.PI * 2 / 9, length = 2.1 + (j % 3) * 0.2;
      leaf([0.7, 4.18, 0], angle, length, 0.12, 0.8, '#368449');
      for (let k = 1; k <= 7; k++) {
        const t = k / 8, spread = Math.sin(t * Math.PI) * 0.7;
        const base: Point = [0.7 + Math.cos(angle) * length * t,
          4.18 + Math.sin(t * Math.PI * 0.85) * 0.8 - t * t * length * 0.22, Math.sin(angle) * length * t];
        for (const side of [-1, 1]) leaf(base, angle + side * 1.05, spread, 0.09, 0.08, j % 2 ? '#438e3d' : '#2e7240');
      }
    }
    for (let j = 0; j < 3; j++) branch([0.6 + j * 0.13, 3.94, -0.08], [0.6 + j * 0.13, 4.16, 0], 0.15, '#84713e', 0.13);
  });
  const banana = model('jungle banana clump', (_, branch, leaf) => {
    for (let stem = 0; stem < 3; stem++) {
      const x = (stem - 1) * 0.35, h = 1.8 + stem * 0.35;
      branch([x, 0, 0], [x + 0.1, h, 0], 0.12, '#729344', 0.06);
      for (let j = 0; j < 5; j++) leaf([x + 0.1, h - j * 0.14, 0], j * 2.4 + stem, 1.4 + (j % 2) * 0.3, 0.32, 0.55, '#378546');
    }
  });
  const fern = model('jungle fern', (_, branch, leaf) => {
    for (let j = 0; j < 7; j++) {
      const angle = j * 2.4;
      branch([0, 0, 0], [Math.cos(angle) * 0.85, 0.48, Math.sin(angle) * 0.85], 0.025, '#789c45', 0.01);
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        for (const side of [-1, 1]) leaf([Math.cos(angle) * t * 0.9, Math.sin(t * Math.PI * 0.7) * 0.55,
          Math.sin(angle) * t * 0.9], angle + side * 0.9, (1 - t) * 0.55, 0.09, 0.08, '#438b48');
      }
    }
  }, false);
  const reeds = model('jungle riverside reeds', (_, branch, leaf) => {
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.4, x = Math.cos(angle) * 0.3, z = Math.sin(angle) * 0.3, h = 0.8 + (j % 3) * 0.25;
      branch([x, 0, z], [x, h, z], 0.025, '#7b9b44', 0.012);
      leaf([x, h * 0.4, z], angle, 0.65, 0.065, 0.5, '#589449');
      if (j % 3 === 0) branch([x, h, z], [x, h + 0.2, z], 0.055, '#8a603e');
    }
  }, false);
  const flowers = model('jungle heliconia flowers', (triangle, branch, leaf) => {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.22, h = 0.85 + j * 0.18;
      branch([x, 0, 0], [x, h, 0], 0.025, '#4a8a3f');
      leaf([x, 0.25, 0], j * 2.4, 0.8, 0.16, 0.6, '#388349');
      for (let k = 0; k < 3; k++) {
        const side = k % 2 ? -1 : 1, y = h - k * 0.13;
        triangle([x, y - 0.14, 0], [x + side * 0.36, y + 0.06, 0], [x, y + 0.05, 0.1], k % 2 ? '#ffb741' : '#ed7148');
      }
    }
  }, false);
  const rock = model('jungle mossy boulders', (triangle) => {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.12, z = (j - 1) * 0.5, radius = 0.38 + j * 0.06;
      for (let k = 0; k < 7; k++) {
        const a = k * Math.PI * 2 / 7, b = (k + 1) * Math.PI * 2 / 7;
        const p: Point = [x + Math.cos(a) * radius, 0.1, z + Math.sin(a) * radius];
        const q: Point = [x + Math.cos(b) * radius, 0.1, z + Math.sin(b) * radius];
        const r: Point = [x + Math.cos(a) * radius * 0.65, radius * 0.9, z + Math.sin(a) * radius * 0.65];
        const s: Point = [x + Math.cos(b) * radius * 0.65, radius * 0.9, z + Math.sin(b) * radius * 0.65];
        triangle(p, r, q, '#627364'); triangle(q, r, s, '#768173');
        triangle(r, [x, radius * 1.1, z], s, k % 2 ? '#608442' : '#7b984c');
      }
    }
  });
  const log = model('jungle fallen log', (_, branch, leaf) => {
    branch([-1.4, 0.3, 0], [1.4, 0.3, 0], 0.28, '#66503a', 0.22);
    branch([-0.25, 0.35, 0], [-0.45, 0.75, 0.4], 0.1, '#7f6545', 0.045);
    for (let j = 0; j < 5; j++) leaf([-0.8 + j * 0.4, 0.53, 0], j * 2.4, 0.4, 0.15, 0.1, '#679547');
  });
  const ruin = model('jungle ancient stone shrine', (triangle, branch) => {
    const block = (y: number, width: number, height: number, tint: string) => {
      const a: Point = [-width, y, -width], b: Point = [width, y, -width];
      const c: Point = [width, y, width], d: Point = [-width, y, width];
      const top = (p: Point): Point => [p[0] * 0.92, p[1] + height, p[2] * 0.92];
      for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) {
        triangle(p, top(p), q, tint); triangle(q, top(p), top(q), tint);
      }
      triangle(top(a), top(c), top(b), '#81945b'); triangle(top(a), top(d), top(c), '#81945b');
    };
    block(0, 0.65, 0.3, '#6d7c67'); block(0.3, 0.6, 0.3, '#85917a');
    block(0.6, 0.54, 1.25, '#7a8870'); block(1.85, 0.63, 0.22, '#97a17e');
    block(2.07, 0.43, 0.35, '#6c8159');
    for (const x of [-0.25, 0.25]) blockEye(x);
    function blockEye(x: number) {
      triangle([x - 0.12, 1.4, -0.55], [x + 0.12, 1.4, -0.55], [x, 1.22, -0.55], '#354f43');
    }
    branch([-0.45, 2.1, -0.5], [-0.4, 0.45, -0.58], 0.045, '#43834b');
  });

  const landmarks = Array.from({ length: 6 }, (_, i) => ({
    z: 18 + i * (course.definition.length - 30) / 6, side: i % 2 ? 1 : -1,
  }));
  const bankTangent = (side: number, z: number) => Math.atan2(
    course.center(z + 0.5) + side * course.halfWidth(z + 0.5)
      - course.center(z - 0.5) - side * course.halfWidth(z - 0.5), 1);

  // Alternating groves fill every stretch, including the approach and finish.
  // Shrubs sit on the wide terraces; tall silhouettes stay behind the river corridor.
  for (let i = 0; i < (course.definition.length + 32) / 4; i++) {
    for (const side of [-1, 1]) {
      const seed = i * 37 + (side + 1) * 971;
      const z = -12 + i * 4 + (rand(seed + 13) - 0.5) * 2.5;
      const yaw = rand(seed + 1) * Math.PI * 2;
      const nearRuin = landmarks.some(p => p.side === side && Math.abs(p.z - z) < 3);
      const tangent = bankTangent(side, z);
      if (rand(seed + 2) < 0.7 + quality.detailDensity * 0.3) {
        palm(side, z + rand(seed + 3) * 1.5, rand(seed + 4) > 0.5 ? 5.1 : 6.7, 0.8 + rand(seed + 5) * 0.35, yaw);
        if (!nearRuin) banana(side, z + 1.5, 3.5 + rand(seed + 14) * 0.4, 0.65 + rand(seed + 6) * 0.25, yaw + 1);
      }
      if (rand(seed + 7) > quality.detailDensity) continue;
      fern(side, z + rand(seed + 8), 1.9 + rand(seed + 15) * 0.35, 0.7 + rand(seed + 9) * 0.3, yaw);
      reeds(side, z + 1, 0.95 + rand(seed + 16) * 0.15, 0.65 + rand(seed + 10) * 0.25, yaw);
      flowers(side, z + 2.5, 1.9 + rand(seed + 17) * 0.4, 0.65 + rand(seed + 11) * 0.2, yaw);
      if (!nearRuin && i % 3 === 0) rock(side, z, 3.725, 0.5 + rand(seed + 12) * 0.15, tangent);
      if (!nearRuin && i % 7 === 2) log(side, z + 1, 3.725, 0.7, Math.PI / 2 + tangent);
    }
  }
  for (const { z, side } of landmarks) {
    ruin(side, z, 3.725, 0.8, bankTangent(side, z));
    fern(side, z + 1.4, 3.6, 0.65, z);
    rock(side, z - 1.5, 3.725, 0.5, bankTangent(side, z - 1.5));
  }
  return casters;
}
