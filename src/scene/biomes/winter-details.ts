import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { CourseRuntime } from '../../levels/types.ts';
import type { QualitySettings } from '../look.ts';
import { createSantaModel } from '../santa-model.ts';

type Triple = [number, number, number];

export function buildWinterDetails(scene: Scene, course: CourseRuntime, quality: QualitySettings) {
  const casters: AbstractMesh[] = [];
  const materials = new Map<string, StandardMaterial>();
  const material = (name: string, color: string, emissive = false, alpha = 1) => {
    const key = `${name}/${color}/${emissive}/${alpha}`;
    let result = materials.get(key);
    if (!result) {
      result = new StandardMaterial(`winter ${key}`, scene);
      result.diffuseColor = Color3.FromHexString(color);
      result.specularColor = Color3.Black();
      if (emissive) result.emissiveColor = Color3.FromHexString(color).scale(0.7);
      result.alpha = alpha;
      materials.set(key, result);
    }
    return result;
  };
  const rand = (seed: number) => {
    const value = Math.sin(seed * 127.1 + 43.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const edge = (side: number, z: number) => course.center(z) + side * course.halfWidth(z);
  const courseLength = course.definition.length;
  const courseZMin = Math.min(5, courseLength / 2), courseZMax = Math.max(courseZMin, courseLength - 5);
  const clampCourseZ = (z: number) => Math.max(courseZMin, Math.min(courseZMax, z));
  const sleighCenter = clampCourseZ(courseLength * 0.52);
  const sleighPassStart = clampCourseZ(sleighCenter - 18);
  const sleighPassEnd = clampCourseZ(sleighCenter + 18);
  const bankHeight = (distance: number) => {
    if (distance < 5.6) return 0.06 + (distance - 0.3) / 5.3 * 0.99;
    if (distance < 8.8) return 1.05 + (distance - 5.6) / 3.2 * 0.63;
    if (distance < 13) return 1.68 + (distance - 8.8) / 4.2 * 0.72;
    return 2.4;
  };
  const tag = (mesh: AbstractMesh, cast = false) => {
    mesh.isPickable = false;
    mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'winter', role: 'decoration' };
    if (cast) { mesh.receiveShadows = true; casters.push(mesh); }
    return mesh;
  };
  const box = (parent: TransformNode, name: string, mat: StandardMaterial, p: Triple,
    s: Triple, cast = false, rotationZ = 0) => {
    const mesh = MeshBuilder.CreateBox(name, { size: 1 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.rotation.z = rotationZ;
    mesh.material = mat; return tag(mesh, cast);
  };
  const ball = (parent: TransformNode, name: string, mat: StandardMaterial, p: Triple,
    s: Triple, cast = false) => {
    const mesh = MeshBuilder.CreateSphere(name, { diameter: 1, segments: 8 }, scene);
    mesh.parent = parent; mesh.position.set(...p); mesh.scaling.set(...s); mesh.material = mat;
    return tag(mesh, cast);
  };

  const wood = [material('cabin spruce', '#80533f'), material('cabin honey pine', '#a96e48'), material('cabin berry red', '#a74743')];
  const darkWood = material('cabin dark timber', '#493a37');
  const roof = [material('cabin pine roof', '#244c58'), material('cabin plum roof', '#67465f'), material('cabin blue roof', '#426779')];
  const snow = material('cabin snow', '#f4f8fa');
  const glass = material('cabin warm window', '#ffbd62', true);
  const iron = material('cabin stove iron', '#4d6067');
  const glow = material('cabin stove glow', '#ff7b3e', true);
  const smokeMaterial = material('cabin chimney smoke', '#c7d3d9', false, 0.4);
  const personCoats = [material('winter coat teal', '#3d9eaa'), material('winter coat coral', '#e06c57'), material('winter coat violet', '#8370bb'), material('winter coat gold', '#edaa4c')];
  const skin = material('winter character face', '#f2bd96');
  const scarf = material('winter scarf', '#f5e9d4');
  const black = material('winter character eyes', '#20343b');
  const sleighRed = material('sleigh red enamel', '#bd3d3e');
  const sleighGold = material('sleigh golden runner', '#e4b95e');
  const reindeerBrown = material('reindeer chestnut', '#966446');
  const antler = material('reindeer antlers', '#d5b68c');

  const makeCabin = (side: number, z: number, seed: number, fireplace: boolean) => {
    const root = new TransformNode('winter cabin scene', scene);
    const distance = 4.5 + rand(seed + 1) * 0.5;
    const x = edge(side, z) + side * distance;
    root.position.set(x, bankHeight(distance), z);
    root.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const hull = wood[Math.floor(rand(seed + 2) * wood.length)];
    const roofMat = roof[Math.floor(rand(seed + 3) * roof.length)];
    const style = Math.floor(rand(seed + 4) * 3);
    const width = style === 1 ? 5.2 : 4.5, depth = style === 2 ? 5.1 : 4.2, wallHeight = style === 1 ? 2.8 : 2.5;
    box(root, 'winter cabin log walls', hull, [0, wallHeight / 2, 0], [width, wallHeight, depth], true);
    box(root, 'winter cabin snowy roof', roofMat, [0, wallHeight + 0.55, 0], [width + 0.9, 0.2, depth + 0.9], true);
    box(root, 'winter cabin roof ridge', snow, [0, wallHeight + 0.72, 0], [0.34, 0.18, depth + 1.05], true);
    box(root, 'winter cabin front gable', hull, [0, wallHeight + 0.75, depth / 2 - 0.06], [width * 0.74, 0.22, 0.15], false, 0.72);
    box(root, 'winter cabin rear gable', hull, [0, wallHeight + 0.75, -depth / 2 + 0.06], [width * 0.74, 0.22, 0.15], false, -0.72);
    box(root, 'winter cabin door', darkWood, [width * 0.28, 0.98, depth / 2 + 0.04], [0.75, 1.95, 0.12]);
    ball(root, 'winter cabin door knob', sleighGold, [width * 0.28 - 0.22, 0.98, depth / 2 + 0.12], [0.11, 0.11, 0.11]);
    for (const windowX of [-width * 0.26, width * 0.03]) {
      box(root, 'winter cabin glowing window', glass, [windowX, 1.62, depth / 2 + 0.05], [0.56, 0.68, 0.09]);
      box(root, 'winter cabin window crossbar', darkWood, [windowX, 1.62, depth / 2 + 0.11], [0.08, 0.68, 0.04]);
      box(root, 'winter cabin window sill', darkWood, [windowX, 1.24, depth / 2 + 0.12], [0.7, 0.09, 0.06]);
    }
    const chimneyX = -width * 0.29;
    const chimneyZ = depth * 0.18;
    box(root, 'winter cabin stone chimney', iron, [chimneyX, wallHeight + 0.78, chimneyZ], [0.64, 1.5, 0.72], true);
    box(root, 'winter cabin chimney snow cap', snow, [chimneyX, wallHeight + 1.56, chimneyZ], [0.9, 0.2, 0.95], true);
    if (fireplace) {
      const stoveFront = depth / 2 + 0.08;
      box(root, 'winter cabin stove hearth', iron, [0.72, 0.62, stoveFront], [0.92, 1.12, 0.12]);
      box(root, 'winter cabin stove fire', glow, [0.72, 0.61, stoveFront + 0.08], [0.48, 0.49, 0.04]);
    }
    // A drifting smoke ribbon is attached to the chimney, and only its soft puffs animate.
    const smoke: AbstractMesh[] = [];
    if (fireplace) for (let i = 0; i < 4; i++) {
      const puff = ball(root, 'winter chimney smoke puff', smokeMaterial, [chimneyX + i * 0.11, wallHeight + 1.85 + i * 0.42, chimneyZ],
        [0.28 + i * 0.08, 0.32 + i * 0.07, 0.28 + i * 0.08]);
      smoke.push(puff);
    }
    return { root, smoke, chimneyX, wallHeight, side };
  };

  const makePerson = (side: number, z: number, seed: number, waving: boolean) => {
    const root = new TransformNode('winter villager scene', scene);
    const distance = 4.1 + rand(seed + 1) * 0.5;
    root.position.set(edge(side, z) + side * distance, bankHeight(distance), z);
    root.scaling.setAll(1.3);
    root.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const coat = personCoats[Math.floor(rand(seed + 2) * personCoats.length)];
    const h = 1.65 + rand(seed + 3) * 0.25;
    ball(root, 'winter villager coat body', coat, [0, h * 0.47, 0], [0.64, 0.76, 0.48], true);
    for (const footX of [-0.2, 0.2]) ball(root, 'winter villager boot', darkWood, [footX, 0.1, 0.12], [0.26, 0.18, 0.43], true);
    ball(root, 'winter villager scarf', scarf, [0, h * 0.75, 0.03], [0.66, 0.18, 0.5]);
    ball(root, 'winter villager face', skin, [0, h * 0.95, 0.08], [0.51, 0.48, 0.46], true);
    for (const sideX of [-0.14, 0.14]) ball(root, 'winter villager eye', black, [sideX, h * 0.99, 0.48], [0.055, 0.08, 0.04]);
    ball(root, 'winter villager hat', coat, [0, h * 1.2, 0.06], [0.59, 0.26, 0.52], true);
    ball(root, 'winter villager hat pom', snow, [0, h * 1.34, 0.06], [0.17, 0.17, 0.17]);
    const arm = new TransformNode('winter villager waving arm', scene);
    arm.parent = root; arm.position.set(waving ? 0.42 : -0.42, h * 0.71, 0);
    box(arm, 'winter villager sleeve', coat, [0, 0.24, 0], [0.22, 0.64, 0.24], true, waving ? -0.7 : 0.45);
    ball(arm, 'winter villager mitten', scarf, [0, 0.56, 0.04], [0.25, 0.2, 0.25]);
    return { root, arm };
  };

  const cabins: ReturnType<typeof makeCabin>[] = [];
  const firstCabinZ = clampCourseZ(Math.min(31, courseLength * 0.12));
  const cabinSpacing = Math.max(1, Math.min(47, courseLength * 0.18));
  const cabinCount = Math.max(1, Math.floor(Math.max(0, courseZMax - firstCabinZ) / cabinSpacing) + 1);
  const fireplaceIndex = Math.min(1, cabinCount - 1);
  for (let index = 0; index < cabinCount; index++) {
    const seed = index * 97 + 700;
    const nominalZ = firstCabinZ + index * cabinSpacing + (rand(seed) - 0.5) * 10;
    const z = clampCourseZ(nominalZ);
    const side = index % 2 ? 1 : -1;
    const cabin = makeCabin(side, z, seed, index === fireplaceIndex || (cabinCount > 3 && index === cabinCount - 2));
    cabins.push(cabin);
  }

  const people: ReturnType<typeof makePerson>[] = [];
  const personSlots = Math.floor((courseLength - 40) / 29);
  for (let index = 0; index < personSlots; index++) {
    const seed = index * 53 + 1900;
    if (rand(seed + 1) > quality.detailDensity * 0.9) continue;
    const z = 25 + index * 29 + (rand(seed + 2) - 0.5) * 11;
    const side = index % 2 ? -1 : 1;
    if (cabins.some(cabin => cabin.side === side && Math.abs(z - cabin.root.position.z) < 10)) continue;
    if (side > 0 && Math.abs(z - sleighCenter) < 24) continue;
    people.push(makePerson(side, z, seed, index % 3 !== 1));
  }

  // One rare landmark: the sleigh glides along the outside of the right bank.
  const sleigh = new TransformNode('winter santa sleigh procession', scene);
  sleigh.setEnabled(false);
  const santa = createSantaModel(scene, { sack: true, wave: true });
  santa.object.parent = sleigh;
  santa.object.position.set(0, 0.85, -1.55);
  santa.object.rotation.y = Math.PI;
  santa.object.scaling.setAll(0.55);
  for (const mesh of santa.object.getChildMeshes(false)) {
    mesh.isPickable = false;
    mesh.metadata = { ...(mesh.metadata ?? {}), biomeId: 'winter', role: 'decoration' };
    if (mesh.name.startsWith('santa-') && mesh.name !== 'santa-shadow' && mesh.material &&
      !mesh.material.needAlphaBlending() && !mesh.material.needAlphaTesting()) {
      mesh.receiveShadows = true;
      casters.push(mesh);
    }
  }
  box(sleigh, 'winter sleigh body', sleighRed, [0, 0.56, -1.7], [1.65, 0.5, 2.25], true);
  box(sleigh, 'winter sleigh gold side', sleighGold, [0, 0.83, -1.7], [1.75, 0.12, 2.3], true);
  box(sleigh, 'winter sleigh back rest', sleighRed, [0, 1.08, -2.36], [1.5, 0.74, 0.22], true);
  for (const side of [-1, 1]) {
    box(sleigh, 'winter sleigh runner', sleighGold, [side * 0.7, 0.17, -1.7], [0.12, 0.15, 3.1], true);
    box(sleigh, 'winter sleigh runner curl', sleighGold, [side * 0.7, 0.28, -0.22], [0.12, 0.48, 0.14], true, side * -0.45);
  }
  const reindeerLegs: TransformNode[] = [];
  for (const index of [0, 1]) {
    const deer = new TransformNode('winter reindeer', scene); deer.parent = sleigh;
    const x = index === 0 ? -0.48 : 0.48, z = 2.1 + index * 1.45;
    ball(deer, 'winter reindeer body', reindeerBrown, [x, 0.83, z], [0.62, 0.62, 1.05], true);
    ball(deer, 'winter reindeer neck', reindeerBrown, [x, 1.24, z + 0.46], [0.28, 0.64, 0.32], true);
    ball(deer, 'winter reindeer head', reindeerBrown, [x, 1.62, z + 0.62], [0.47, 0.43, 0.5], true);
    ball(deer, 'winter reindeer nose', index === 0 ? glow : reindeerBrown, [x, 1.59, z + 0.93], [0.2, 0.18, 0.18]);
    for (const antlerSide of [-1, 1]) {
      box(deer, 'winter reindeer antler', antler, [x + antlerSide * 0.28, 2.03, z + 0.56], [0.12, 0.67, 0.12], true, antlerSide * 0.25);
      box(deer, 'winter reindeer antler tine', antler, [x + antlerSide * 0.46, 2.17, z + 0.54], [0.1, 0.3, 0.1], true, antlerSide * 0.4);
    }
    for (const legSide of [-1, 1]) for (const legZ of [-0.3, 0.3]) {
      const leg = new TransformNode('winter reindeer trotting leg', scene);
      leg.parent = deer; leg.position.set(x + legSide * 0.2, 0.58, z + legZ);
      box(leg, 'winter reindeer leg', reindeerBrown, [0, -0.24, 0], [0.15, 0.62, 0.16], true);
      reindeerLegs.push(leg);
    }
  }
  const sleighSideDistance = 2.2;
  let sleighProgress = 0;
  let previousTime = 0;

  return {
    casters,
    update(time: number, courseZ = course.definition.startZ) {
      const animationDt = Math.min(0.05, Math.max(0, time - previousTime));
      if (time < previousTime) sleighProgress = 0;
      previousTime = time;
      for (const cabin of cabins) cabin.smoke.forEach((puff, index) => {
        const phase = time * 0.8 + index * 1.7;
        puff.position.x = cabin.chimneyX + Math.sin(phase) * 0.12 + index * 0.1;
        puff.position.y = cabin.wallHeight + 1.8 + ((time * 0.7 + index * 0.24) % 1.2);
        puff.scaling.setAll(0.48 + index * 0.065 + Math.sin(phase) * 0.04);
      });
      people.forEach(({ arm }, index) => { arm.rotation.z = Math.sin(time * 2 + index) * 0.22; });
      const passStart = clampCourseZ(sleighPassStart - 8);
      const passEnd = clampCourseZ(sleighPassEnd + 8);
      const currentProgress = Math.max(0, Math.min(1, (courseZ - passStart) / Math.max(1, passEnd - passStart)));
      sleighProgress = Math.max(sleighProgress, currentProgress);
      sleigh.setEnabled(courseZ >= passStart && courseZ <= passEnd);
      const sleighZNow = clampCourseZ(sleighPassStart + sleighProgress * (sleighPassEnd - sleighPassStart));
      sleigh.position.set(edge(1, sleighZNow) + sleighSideDistance, bankHeight(sleighSideDistance) + Math.sin(time * 2.2) * 0.16, sleighZNow);
      santa.update(animationDt);
      reindeerLegs.forEach((leg, index) => { leg.rotation.x = Math.sin(time * 8 + index * Math.PI / 2) * 0.32; });
    },
  };
}
