import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { createCoralBarrier } from '../canyon-details.ts';
import type { CourseRuntime, BiomeId } from '../../levels/types.ts';
import { DESERT_LOOK } from '../biomes/desert-look.ts';
import { createRiverRockPlace } from './rock-mesh.ts';
import { createBlowers } from './blowers.ts';

export function capFitsRock(radius: number, offsetX: number, offsetZ: number, width: number, depth: number): boolean {
  return Number.isFinite(radius) && radius > 0
    && [offsetX, offsetZ, width, depth].every(Number.isFinite)
    && width > 0 && depth > 0
    && Math.hypot(offsetX, offsetZ) + Math.hypot(width / 2, depth / 2) <= radius;
}

export function createObstacles(scene: Scene, course: CourseRuntime, biomeId: BiomeId) {
  const casters: AbstractMesh[] = [];
  const colors = biomeId === 'desert' ? DESERT_LOOK.rockColors : ['#8fa8b4', '#7896a8', '#9aabb7'];
  const accentColor = biomeId === 'desert' ? DESERT_LOOK.rockMoss : biomeId === 'winter' ? '#f5fbff' : '#98b96a';
  const materials = new Map<string, StandardMaterial>();
  const mat = (color: string) => {
    let material = materials.get(color);
    if (!material) {
      const existing = scene.getMaterialByName(color);
      material = existing instanceof StandardMaterial ? existing : new StandardMaterial(color, scene);
      material.diffuseColor = Color3.FromHexString(color); material.specularColor = Color3.Black();
      materials.set(color, material);
    }
    return material;
  };
  const rockPlace = colors.map(color => createRiverRockPlace(scene, mat(color), mesh => {
    mesh.metadata = { biomeId, role: 'obstacle' }; casters.push(mesh);
  }));
  const rockAccentPlace = (x: number, y: number, z: number, scaling: [number, number, number], rotation: number, rockIndex: number) => {
    const mesh = MeshBuilder.CreateSphere(biomeId === 'winter' ? 'snow cap' : 'rock moss', { diameter: 1, segments: 5 }, scene);
    mesh.position.set(x, y, z); mesh.scaling.set(...scaling); mesh.rotation.y = rotation; mesh.material = mat(accentColor);
    mesh.metadata = { biomeId, role: 'decoration', rockIndex };
    return mesh;
  };
  course.rocks.forEach((rock, index) => {
    const r = rock.radius, a = index * 1.4;
    const main = rockPlace[index % rockPlace.length](rock.x, r * 0.2, rock.z, [r * 2, r * 1.5, r * 1.9], a);
    main.metadata = { biomeId, role: 'obstacle', rockIndex: index };
    const accentScaling: [number, number, number] = biomeId === 'winter' ? [r * 0.7, r * 0.14, r * 0.7] : [r * 0.65, 0.12, r * 0.55];
    const accentX = rock.x - 0.1;
    if (biomeId === 'winter' && !capFitsRock(r, accentX - rock.x, 0, accentScaling[0], accentScaling[2])) {
      throw new Error(`Snow cap exceeds collision radius for rock ${index}`);
    }
    rockAccentPlace(accentX, biomeId === 'winter' ? r * 1.08 : r * 0.68, rock.z, accentScaling, a, index);
    for (let k = 0; k < 2; k++) {
      const t = a + k * 2.4 + 1, s = r * (0.2 + 0.04 * k);
      const companion = rockPlace[(index + k + 1) % rockPlace.length](rock.x + Math.cos(t) * r * 0.68, s * 0.2, rock.z + Math.sin(t) * r * 0.68, [s * 2, s * 1.4, s * 1.8], t);
      companion.metadata = { biomeId, role: 'decoration', rockIndex: index };
    }
  });
  const updateBlowers = createBlowers(scene, course, mat, casters);
  const gates = course.gates.map(gate => {
    const firstCaster = casters.length;
    const root = createCoralBarrier(scene, gate.x, gate.z, gate.halfLength, n => {
      const a = Math.sin(n * 127.1 + 43.7) * 43758.5453; return a - Math.floor(a);
    }, mat, casters);
    root.rotation.y = -gate.angleAt(0);
    root.metadata = { biomeId, role: 'obstacle', gate: true };
    for (const mesh of casters.slice(firstCaster)) mesh.metadata = root.metadata;
    return { gate, root };
  });
  return {
    casters,
    update(elapsed: number) {
      updateBlowers(elapsed);
      for (const { gate, root } of gates) root.rotation.y = -gate.angleAt(elapsed);
    },
  };
}
