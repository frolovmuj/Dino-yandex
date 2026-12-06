import type { LevelId } from '../levels/types.ts';

export type LevelResult = { completed: boolean; bestTime: number | null; courseRevision: 3 | 4 };
export type CampaignProgress = {
  version: 3;
  levels: Record<LevelId, LevelResult>;
};

export const COURSE_REVISIONS = { desert: 3, winter: 4 } as const;

export function createProgress(): CampaignProgress {
  return { version: 3, levels: {
    desert: { completed: false, bestTime: null, courseRevision: 3 },
    winter: { completed: false, bestTime: null, courseRevision: 4 },
  } };
}

export function isUnlocked(_progress: CampaignProgress, id: string): id is LevelId {
  return id === 'desert' || id === 'winter';
}

export function recordFinish(progress: CampaignProgress, id: LevelId, elapsed: number): CampaignProgress {
  if (!isUnlocked(progress, id)) throw new Error(`Level is locked: ${id}`);
  if (!Number.isFinite(elapsed) || elapsed <= 0) throw new Error('Finish time must be finite and greater than zero');
  const previousBest = progress.levels[id].bestTime;
  return { version: 3, levels: { ...progress.levels, [id]: {
    completed: true, courseRevision: COURSE_REVISIONS[id],
    bestTime: previousBest === null ? elapsed : Math.min(previousBest, elapsed),
  } } };
}

export function nextLevelId(id: LevelId): LevelId | null { return id === 'desert' ? 'winter' : null; }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Read current v3 and historical v1/v2 shapes into the two-level campaign. */
export function decodeProgress(raw: string | null, legacy = false): CampaignProgress | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !isObject(parsed.levels)) return null;
    if (legacy && parsed.version !== 1) return null;
    const version = parsed.version;
    if (version !== 1 && version !== 2 && version !== 3) return null;
    const result = createProgress();
    for (const id of ['desert', 'winter'] as const) {
      const value = parsed.levels[id];
      if (!isObject(value) || typeof value.completed !== 'boolean') return null;
      const revision = version === 1 ? 1 : value.courseRevision;
      if (version !== 1 && revision !== 1 && revision !== 2 && revision !== 3 && revision !== 4) return null;
      const validTime = typeof value.bestTime === 'number' && Number.isFinite(value.bestTime) && value.bestTime > 0;
      if (value.bestTime !== null && !validTime) return null;
      if (!value.completed && value.bestTime !== null) return null;
      if (version === 1 && value.completed && !validTime) return null;
      // Preserve desert records; changed winter mechanics invalidate its previous times.
      // V1 timestamps were never comparable with the current courses.
      const keepTime = version === 3 && revision === COURSE_REVISIONS[id] ||
        version === 2 && (revision === 2 || revision === 3) && id === 'desert';
      result.levels[id] = { completed: value.completed,
        bestTime: keepTime ? value.bestTime as number | null : null, courseRevision: COURSE_REVISIONS[id] };
    }
    return result;
  } catch { return null; }
}

export function parseProgress(raw: string | null): CampaignProgress {
  return decodeProgress(raw) ?? decodeProgress(raw, true) ?? createProgress();
}
