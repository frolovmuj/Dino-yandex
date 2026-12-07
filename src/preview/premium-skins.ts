import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '@babylonjs/core/scene.js';

const mat = (scene: Scene, name: string, hex: number, specular = 0.18, emissive = 0) => {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromInts((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
  m.specularColor.setAll(specular);
  if (emissive) m.emissiveColor = Color3.FromInts((emissive >> 16) & 255, (emissive >> 8) & 255, emissive & 255);
  return m;
};
const ball = (scene: Scene, name: string, parent: TransformNode, material: StandardMaterial, p: [number, number, number], s: [number, number, number], segments = 16) => {
  const m = MeshBuilder.CreateSphere(name, { diameter: 1, segments }, scene);
  m.parent = parent; m.position.set(...p); m.scaling.set(...s); m.material = material; return m;
};
const tube = (scene: Scene, name: string, parent: TransformNode, material: StandardMaterial, points: [number, number, number][], radius: number) => {
  const m = MeshBuilder.CreateTube(name, { path: points.map(p => new Vector3(...p)), radius, tessellation: 10 }, scene);
  m.parent = parent; m.material = material; return m;
};
const nodes = (scene: Scene) => {
  const body = scene.getTransformNodeByName('dino-body-animation');
  const head = scene.getTransformNodeByName('dino-head');
  if (!body || !head) throw new Error('Dinosaur preview nodes are missing');
  return { body, head };
};
const disableSpikes = (scene: Scene) => scene.meshes.filter(m => m.name === 'dino-back-spike' || m.name === 'dino-tail-spike').forEach(m => m.setEnabled(false));

export function applyCaptainFeatures(scene: Scene) {
  const { body, head } = nodes(scene); disableSpikes(scene);
  const white = mat(scene, 'captain white', 0xf7f7f2, 0.12), navy = mat(scene, 'captain navy', 0x12345a), gold = mat(scene, 'captain gold', 0xf4bd43, 0.38);
  const red = mat(scene, 'lifebuoy red', 0xe5463a), rope = mat(scene, 'lifebuoy white', 0xffffff);
  const hat = new TransformNode('captain peaked cap', scene); hat.parent = head;
  const crown = MeshBuilder.CreateCylinder('captain broad white crown', { diameterTop: 1.42, diameterBottom: 1.58, height: 0.4, tessellation: 24 }, scene);
  crown.parent = hat; crown.position.set(0, 3.91, 0.4); crown.scaling.z = 0.72; crown.material = white;
  const band = MeshBuilder.CreateTorus('captain navy hat band', { diameter: 1.52, thickness: 0.13, tessellation: 24 }, scene);
  band.parent = hat; band.position.set(0, 3.77, 0.4); band.scaling.z = 0.72; band.material = navy;
  const brim = MeshBuilder.CreateCylinder('captain projecting visor', { diameterTop: 1.15, diameterBottom: 1.86, height: 0.1, tessellation: 24 }, scene);
  brim.parent = hat; brim.position.set(0, 3.72, 0.48); brim.scaling.z = 0.7; brim.material = navy;
  const anchor = MeshBuilder.CreateTorus('cap gold anchor ring', { diameter: 0.22, thickness: 0.035, tessellation: 12 }, scene);
  anchor.parent = hat; anchor.position.set(0, 3.91, 0.99); anchor.rotation.x = Math.PI / 2; anchor.material = gold;
  tube(scene, 'cap anchor shank', hat, gold, [[0, 3.8, 1.0], [0, 4.02, 1.0]], 0.035);
  tube(scene, 'cap anchor crossbar', hat, gold, [[-0.12, 3.94, 1.0], [0.12, 3.94, 1.0]], 0.03);

  // A broad sailor collar sits over the shoulders and makes a clean V below the chin.
  ball(scene, 'sailor collar back yoke', body, navy, [0, 2.0, -0.57], [0.92, 0.28, 0.42]);
  for (const side of [-1, 1]) {
    const panel = ball(scene, `sailor collar V panel ${side}`, body, white, [side * 0.46, 1.88, 1.03], [0.43, 0.2, 0.43]);
    panel.rotation.z = side * -0.5;
    tube(scene, `sailor blue collar stripe ${side}`, body, navy, [[side * 0.18, 1.96, 1.36], [side * 0.38, 1.82, 1.43], [side * 0.61, 1.73, 1.34]], 0.035);
  }
  // A thick vertical ring hangs at the hip like real belt equipment.
  const ring = MeshBuilder.CreateTorus('wearable red white lifebuoy', { diameter: 0.78, thickness: 0.17, tessellation: 28 }, scene);
  ring.parent = body; ring.position.set(1.12, 0.98, 0.6); ring.rotation.z = Math.PI / 2; ring.material = rope;
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const patch = ball(scene, `lifebuoy red segment ${a}`, body, red,
      [1.19, 0.98 + Math.cos(a) * 0.36, 0.6 + Math.sin(a) * 0.36], [0.11, 0.19, 0.17], 10);
    patch.rotation.x = a;
  }
  // Simple anchor applique on the visible chest.
  const chestAnchor = MeshBuilder.CreateTorus('captain chest anchor ring', { diameter: 0.24, thickness: 0.045, tessellation: 12 }, scene);
  chestAnchor.parent = body; chestAnchor.position.set(0, 1.22, 1.36); chestAnchor.rotation.x = Math.PI / 2; chestAnchor.material = gold;
  tube(scene, 'captain chest anchor stem', body, gold, [[0, 1.04, 1.38], [0, 1.4, 1.38]], 0.045);
  tube(scene, 'captain chest anchor arms', body, gold, [[-0.17, 1.15, 1.38], [0, 1.1, 1.38], [0.17, 1.15, 1.38]], 0.035);
}

export function applyVolcanoFeatures(scene: Scene) {
  const { body, head } = nodes(scene); disableSpikes(scene);
  const obsidian = mat(scene, 'volcano matte obsidian', 0x17191d, 0.08), facet = mat(scene, 'volcano slate facets', 0x30343a, 0.12);
  const lava = mat(scene, 'volcano bright lava', 0xff6a12, 0.25, 0xff4b00), hot = mat(scene, 'volcano hot core', 0xffd24a, 0.1, 0xff8b00);
  const skin = scene.getMaterialByName('dino supplied green');
  if (skin instanceof StandardMaterial) {
    const size = 512;
    const paths: [number, number][][] = [
      [[34, 0], [72, 75], [52, 130], [112, 186], [86, 253], [146, 321], [127, 405], [178, 512]],
      [[72, 75], [22, 107], [0, 160]], [[112, 186], [178, 172], [228, 210], [278, 190]],
      [[146, 321], [210, 298], [250, 340], [310, 326], [356, 370]], [[127, 405], [76, 438], [52, 493]],
      [[278, 190], [315, 128], [292, 72], [344, 18]], [[310, 326], [290, 395], [338, 449], [319, 512]],
      [[356, 370], [421, 344], [456, 294], [512, 312]], [[421, 344], [430, 410], [488, 448]],
      [[228, 210], [238, 145], [208, 90], [226, 24]], [[210, 298], [176, 250], [190, 220]],
    ];
    const paintCracks = (texture: DynamicTexture, base: string, outer: string, core: string) => {
      const ctx = texture.getContext(); ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
      const stroke = (color: string, width: number) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'bevel';
        for (const path of paths) {
          ctx.beginPath(); path.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        }
      };
      stroke(outer, 20); stroke(core, 8); texture.update(false);
    };
    const diffuse = new DynamicTexture('volcano branching lava diffuse', { width: size, height: size }, scene, false);
    paintCracks(diffuse, '#202226', '#ff6814', '#ffe263');
    const emissive = new DynamicTexture('volcano branching lava emission', { width: size, height: size }, scene, false);
    paintCracks(emissive, '#000000', '#ff4b00', '#ffd23f');
    skin.diffuseColor = Color3.White(); skin.diffuseTexture = diffuse; skin.emissiveTexture = emissive;
    skin.specularColor.setAll(0.06);
  }
  // Oversized, flat shaded armor plates establish a rocky silhouette.
  const plate = (name: string, parent: TransformNode, p: [number, number, number], size: [number, number, number], material = obsidian) => {
    const m = MeshBuilder.CreatePolyhedron(name, { type: 1, size: 1 }, scene);
    m.parent = parent; m.position.set(...p); m.scaling.set(...size); m.material = material; m.convertToFlatShadedMesh(); return m;
  };
  for (const side of [-1, 1]) {
    plate(`obsidian shoulder slab ${side}`, body, [side * 0.96, 1.82, 0.18], [0.62, 0.53, 0.68], facet);
    plate(`obsidian brow ${side}`, head, [side * 0.73, 3.55, 0.62], [0.4, 0.3, 0.38]);
  }
  plate('volcanic forehead crest', head, [0, 3.77, 0.37], [0.58, 0.38, 0.4], facet);
  for (const [z, y, width] of [[-0.1, 2.48, 0.52], [-0.72, 2.3, 0.48], [-1.25, 1.95, 0.38]] as const) {
    plate(`back obsidian armor ${z}`, body, [0, y, z], [width, 0.34, 0.36], facet);
    // Bright channels trace the exposed seams along either side of each armored ridge.
    for (const side of [-1, 1]) tube(scene, `lava seam ${z} ${side}`, body, lava,
      [[side * 0.19, y - 0.23, z + 0.02], [side * 0.31, y - 0.08, z + 0.02], [side * 0.24, y + 0.04, z + 0.02]], 0.045);
  }
  // Angular lava fissures on the front flank, visibly raised over the body surface.
  tube(scene, 'volcano chest fissure', body, lava, [[-0.42, 1.73, 1.14], [-0.28, 1.48, 1.3], [-0.43, 1.22, 1.28], [-0.2, 0.98, 1.25]], 0.055);
  tube(scene, 'volcano fissure hot core', body, hot, [[-0.42, 1.7, 1.19], [-0.29, 1.48, 1.35], [-0.42, 1.24, 1.33]], 0.018);
  // A large broken volcanic crown rises above the eyes as a flame-like crater rim.
  const crown = new TransformNode('volcano crown', scene); crown.parent = head;
  for (const [i, x] of [-0.62, -0.2, 0.22, 0.64].entries()) {
    const h = i === 2 ? 0.78 : 0.58;
    const spike = MeshBuilder.CreateCylinder(`volcano crown basalt tooth ${i}`, { diameterTop: 0.015, diameterBottom: 0.43, height: h, tessellation: 6 }, scene);
    spike.parent = crown; spike.position.set(x, 3.86 + h * 0.47, 0.32); spike.rotation.z = -x * 0.35; spike.material = obsidian; spike.convertToFlatShadedMesh();
    const flame = MeshBuilder.CreateCylinder(`volcano crown glowing core ${i}`, { diameterTop: 0.012, diameterBottom: 0.16, height: h * 0.65, tessellation: 5 }, scene);
    flame.parent = crown; flame.position.set(x, 3.82 + h * 0.39, 0.52); flame.rotation.z = -x * 0.35; flame.material = lava;
  }
  // Tail armor tracks the moving tail hierarchy.
  for (let i = 0; i < 3; i++) {
    const tail = scene.getTransformNodeByName(`dino-tail-segment-${i}`); if (!tail) continue;
    const r = 0.62 - i * 0.09;
    plate(`tail obsidian plate ${i}`, tail, [0, r * 0.72, -0.02], [r * 0.84, 0.28, r * 0.4]);
    tube(scene, `tail lava seam ${i}`, tail, lava, [[-r * 0.5, r * 0.7, 0.08], [0, r * 0.9, 0.08], [r * 0.5, r * 0.7, 0.08]], 0.035);
  }
}

export function applyKingFeatures(scene: Scene) {
  const { body, head } = nodes(scene); disableSpikes(scene);
  const gold = mat(scene, 'king polished gold', 0xf2bd48, 0.42), goldLight = mat(scene, 'king gold highlights', 0xffdd75, 0.34);
  const purple = mat(scene, 'king royal velvet', 0x64213f, 0.12), lining = mat(scene, 'king mantle lining', 0x35172c, 0.1);
  const fur = mat(scene, 'king ermine trim', 0xfff7df, 0.08), gemRed = mat(scene, 'king ruby', 0xd82c57, 0.28), gemBlue = mat(scene, 'king sapphire', 0x48c9ed, 0.28);
  // Crown sits above the brow; its wide band and five raised points form a readable silhouette.
  const crownBand = MeshBuilder.CreateCylinder('king crown band', { diameterTop: 1.08, diameterBottom: 1.16, height: 0.28, tessellation: 24 }, scene);
  crownBand.parent = head; crownBand.position.set(0, 3.83, 0.48); crownBand.scaling.z = 0.78; crownBand.material = gold;
  const crownXs = [-0.46, -0.23, 0, 0.23, 0.46];
  for (const [i, x] of crownXs.entries()) {
    const tooth = MeshBuilder.CreateCylinder(`king crown point ${i}`, { diameterTop: 0.02, diameterBottom: 0.25, height: i === 2 ? 0.48 : 0.34, tessellation: 7 }, scene);
    tooth.parent = head; tooth.position.set(x, 4.16 + (i === 2 ? 0.07 : 0), 0.48); tooth.material = goldLight;
    const z = 0.48 + 0.39 * Math.sqrt(1 - (x / 0.58) ** 2) + 0.02;
    ball(scene, `king crown jewel ${i}`, head, i % 2 ? gemBlue : gemRed, [x, 3.91, z], [0.09, 0.11, 0.055], 10);
  }
  // One folded, curved shell wraps the rear half from shoulders to a broad hem.
  const cape = new Mesh('king continuous folded mantle', scene); cape.parent = body;
  const steps = 32, levels = [2.05, 1.2, 0.45], radiiX = [1.18, 1.3, 1.45], radiiZ = [1.35, 1.6, 1.5];
  const positions: number[] = [], indices: number[] = [], uvs: number[] = [];
  const capePoint = (row: number, step: number, inset = 0) => {
    const theta = Math.PI * step / steps;
    const fold = 0.035 * Math.cos(theta * 12) * Math.sin(theta);
    const rx = radiiX[row]! + fold - inset, rz = radiiZ[row]! + fold - inset;
    return [Math.cos(theta) * rx, levels[row]!, -0.15 - Math.sin(theta) * rz];
  };
  for (let row = 0; row < levels.length; row++) for (let step = 0; step <= steps; step++) {
    positions.push(...capePoint(row, step)); uvs.push(step / steps, row / (levels.length - 1));
  }
  for (let row = 0; row < levels.length - 1; row++) for (let step = 0; step < steps; step++) {
    const a = row * (steps + 1) + step, b = a + 1, c = a + steps + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const normals: number[] = []; VertexData.ComputeNormals(positions, indices, normals);
  const capeData = new VertexData(); capeData.positions = positions; capeData.indices = indices; capeData.normals = normals; capeData.uvs = uvs; capeData.applyToMesh(cape);
  purple.backFaceCulling = false; purple.twoSidedLighting = true; cape.material = purple;
  // Shallow dark folds follow the same curved shell and stay integrated with it.
  for (const foldTheta of [0.55, 1.05, 1.57, 2.1, 2.6]) {
    const foldPoints: [number, number, number][] = [];
    for (let row = 0; row < levels.length; row++) {
      const step = Math.round(foldTheta / Math.PI * steps), point = capePoint(row, step, 0.025);
      foldPoints.push([point[0]!, point[1]! + 0.015, point[2]!]);
    }
    tube(scene, `king mantle sewn fold ${foldTheta}`, body, lining, foldPoints, 0.024);
  }
  // Continuous pale fur traces both side edges and the wide curved bottom hem.
  for (const edge of [0, steps]) {
    const path = levels.map((_, row) => capePoint(row, edge, -0.025) as [number, number, number]);
    tube(scene, `king mantle fur side edge ${edge}`, body, fur, path, 0.075);
  }
  const hem: [number, number, number][] = [];
  for (let step = 0; step <= steps; step++) hem.push(capePoint(2, step, -0.025) as [number, number, number]);
  tube(scene, 'king mantle continuous fur hem', body, fur, hem, 0.085);
  // Continuous fluffy collar across the shoulders, plus a visible front edge on each lapel.
  for (let i = 0; i < 9; i++) {
    const x = -0.9 + i * 0.225;
    ball(scene, `king fur collar puff ${i}`, body, fur, [x, 2.06 - Math.abs(x) * 0.12, -0.93], [0.25, 0.22, 0.28], 10);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    ball(scene, `king front fur trim ${side} ${i}`, body, fur, [side * (1.17 - i * 0.035), 2.0 - i * 0.31, 0.72], [0.17, 0.17, 0.17], 10);
  }
  // Large raised shoulder guards overlap the cape and frame the body.
  for (const side of [-1, 1]) {
    const pauldron = ball(scene, `king gold pauldron ${side}`, body, gold, [side * 1.02, 1.78, 0.48], [0.53, 0.38, 0.47], 12);
    pauldron.convertToFlatShadedMesh();
    ball(scene, `king pauldron crest ${side}`, body, goldLight, [side * 1.02, 2.08, 0.59], [0.16, 0.18, 0.12], 10);
  }
  // Oversized dimensional clasp and medal on the exposed chest.
  const medallion = MeshBuilder.CreateCylinder('king large chest medallion', { diameter: 0.54, height: 0.14, tessellation: 12 }, scene);
  medallion.parent = body; medallion.position.set(0, 1.42, 1.42); medallion.rotation.x = Math.PI / 2; medallion.material = gold;
  ball(scene, 'king medallion jewel', body, gemRed, [0, 1.42, 1.52], [0.14, 0.14, 0.07], 10);
  tube(scene, 'king clasp chain left', body, gold, [[-0.28, 1.65, 1.2], [0, 1.47, 1.44]], 0.045);
  tube(scene, 'king clasp chain right', body, gold, [[0.28, 1.65, 1.2], [0, 1.47, 1.44]], 0.045);
}
