import type { LevelId } from '../levels/types.ts';

export type LevelResult = { completed: boolean; bestTime: number | null };
export type CampaignProgress = {
  version: 1;
  levels: Record<LevelId, LevelResult>;
};

export function createProgress(): CampaignProgress {
  return {
    version: 1,
    levels: {
      desert: { completed: false, bestTime: null },
      jungle: { completed: false, bestTime: null },
      winter: { completed: false, bestTime: null },
    },
  };
}

export function isUnlocked(progress: CampaignProgress, id: LevelId): boolean {
  switch (id) {
    case 'desert': return true;
    case 'jungle': return progress.levels.desert.completed;
    case 'winter': return progress.levels.desert.completed && progress.levels.jungle.completed;
  }
}

export function recordFinish(
  progress: CampaignProgress,
  id: LevelId,
  elapsed: number,
): CampaignProgress {
  if (!isUnlocked(progress, id)) throw new Error(`Level is locked: ${id}`);
  if (!Number.isFinite(elapsed) || elapsed <= 0) throw new Error('Finish time must be finite and greater than zero');

  const previousBest = progress.levels[id].bestTime;
  const nextResult: LevelResult = {
    completed: true,
    bestTime: previousBest === null ? elapsed : Math.min(previousBest, elapsed),
  };
  return {
    version: 1,
    levels: {
      desert: id === 'desert'
        ? nextResult
        : { ...progress.levels.desert },
      jungle: id === 'jungle'
        ? nextResult
        : { ...progress.levels.jungle },
      winter: id === 'winter'
        ? nextResult
        : { ...progress.levels.winter },
    },
  };
}

export function nextLevelId(id: LevelId): LevelId | null {
  switch (id) {
    case 'desert': return 'jungle';
    case 'jungle': return 'winter';
    case 'winter': return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLevelResult(value: unknown): value is LevelResult {
  if (!isObject(value) || typeof value.completed !== 'boolean') return false;
  if (value.completed) {
    return typeof value.bestTime === 'number' && Number.isFinite(value.bestTime) && value.bestTime > 0;
  }
  return value.bestTime === null;
}

export function parseProgress(raw: string | null): CampaignProgress {
  const empty = createProgress();
  if (raw === null) return empty;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || parsed.version !== 1 || !isObject(parsed.levels)) return empty;

    const sourceLevels = parsed.levels;
    if (!Object.hasOwn(sourceLevels, 'desert') || !Object.hasOwn(sourceLevels, 'jungle') || !Object.hasOwn(sourceLevels, 'winter')) return empty;

    const desert = sourceLevels.desert;
    const jungle = sourceLevels.jungle;
    const winter = sourceLevels.winter;
    if (!isLevelResult(desert) || !isLevelResult(jungle) || !isLevelResult(winter)) return empty;
    if (jungle.completed && !desert.completed) return empty;
    if (winter.completed && (!desert.completed || !jungle.completed)) return empty;

    return {
      version: 1,
      levels: {
        desert: { completed: desert.completed, bestTime: desert.bestTime },
        jungle: { completed: jungle.completed, bestTime: jungle.bestTime },
        winter: { completed: winter.completed, bestTime: winter.bestTime },
      },
    };
  } catch {
    return empty;
  }
}
