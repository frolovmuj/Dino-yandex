import { DESERT_LEVEL } from './desert.ts';
import { WINTER_LEVEL } from './winter.ts';
import type { LevelDefinition, LevelId } from './types.ts';

export * from './types.ts';
export { DESERT_LEVEL, WINTER_LEVEL };
export const LEVELS: readonly LevelDefinition[] = [DESERT_LEVEL, WINTER_LEVEL];

export function isLevelId(value: unknown): value is LevelId {
  return value === 'desert' || value === 'winter';
}

export function getLevel(id: LevelId): LevelDefinition {
  const level = LEVELS.find(candidate => candidate.id === id);
  if (!level) throw new Error(`Unknown level id: ${String(id)}`);
  return level;
}
