import type { BiomeId } from '../../levels/types.ts';
import type { BiomeDefinition } from './types.ts';
import { DESERT_LOOK } from './desert-look.ts';
import { buildDesert } from './desert.ts';
import { JUNGLE_BIOME } from './jungle.ts';
import { WINTER_BIOME } from './winter.ts';

const biomes: Readonly<Record<BiomeId, BiomeDefinition | undefined>> = {
  desert: { id: 'desert', look: DESERT_LOOK, build: buildDesert },
  jungle: JUNGLE_BIOME,
  winter: WINTER_BIOME,
};

export function getBiome(id: BiomeId): BiomeDefinition {
  const biome = biomes[id];
  if (!biome) throw new Error(`Biome "${id}" is not implemented yet.`);
  return biome;
}
