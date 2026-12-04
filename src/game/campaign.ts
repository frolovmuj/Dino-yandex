import type { LevelId } from '../levels/types.ts';

export type LevelResult = { completed: boolean; bestTime: number | null; courseRevision: 2 };
export type CampaignProgress = {
  version: 2;
  levels: Record<LevelId, LevelResult>;
};

export function createProgress(): CampaignProgress {
  return {
    version: 2,
    levels: {
      desert: { completed: false, bestTime: null, courseRevision: 2 },
      jungle: { completed: false, bestTime: null, courseRevision: 2 },
      winter: { completed: false, bestTime: null, courseRevision: 2 },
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
    courseRevision: 2,
    bestTime: previousBest === null ? elapsed : Math.min(previousBest, elapsed),
  };
  return {
    version: 2,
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

export function decodeProgress(raw: string | null, legacy = false): CampaignProgress | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || parsed.version !== (legacy ? 1 : 2) || !isObject(parsed.levels)) return null;
    const result = createProgress();
    for (const id of ['desert', 'jungle', 'winter'] as const) {
      const value = parsed.levels[id];
      if (!isObject(value) || typeof value.completed !== 'boolean') return null;
      if (!legacy && value.courseRevision !== 2) return null;
      const validTime = typeof value.bestTime === 'number' && Number.isFinite(value.bestTime) && value.bestTime > 0;
      if (value.bestTime !== null && !validTime) return null;
      if (!value.completed && value.bestTime !== null) return null;
      if (legacy && value.completed && !validTime) return null;
      result.levels[id] = { completed: value.completed, bestTime: legacy && id === 'desert' ? null : value.bestTime as number | null, courseRevision: 2 };
    }
    if (result.levels.jungle.completed && !result.levels.desert.completed) return null;
    if (result.levels.winter.completed && !result.levels.jungle.completed) return null;
    return result;
  } catch { return null; }
}

export function parseProgress(raw: string | null): CampaignProgress {
  return decodeProgress(raw) ?? createProgress();
}
