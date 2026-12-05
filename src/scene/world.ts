import type { Scene } from '@babylonjs/core/scene.js';
import type { LevelDefinition } from '../levels/types.ts';
import type { QualitySettings } from './look.ts';
import type { WorldHandle } from './world-types.ts';
import { createWater } from './common/water.ts';
import { createObstacles } from './common/obstacles.ts';
import { createMarkers } from './common/markers.ts';
import { getBiome } from './biomes/registry.ts';

export function createWorld(scene: Scene, level: LevelDefinition, quality: QualitySettings): WorldHandle {
  const { course, biomeId } = level;
  const biome = getBiome(biomeId);
  const water = createWater(scene, course, biome.look);
  const obstacles = createObstacles(scene, course, biomeId);
  const markers = createMarkers(scene, course, biomeId);
  const land = biome.build(scene, course, quality);
  const casters = [...obstacles.casters, ...land.casters];
  for (const mesh of scene.meshes) {
    mesh.metadata ??= { biomeId, role: mesh.name === 'river' ? 'water' : 'decoration' };
    if (mesh.metadata.biomeId === undefined) mesh.metadata.biomeId = biomeId;
  }
  return {
    casters,
    update(time, elapsed, reachedZ, courseZ, animationDt = 0) {
      water.update(time, courseZ); obstacles.update(elapsed, animationDt, courseZ); markers.update(time, reachedZ); land.update(time, courseZ);
    },
  };
}
