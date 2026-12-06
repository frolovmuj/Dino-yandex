import { createProgress, decodeProgress } from './campaign.ts';
import type { CampaignProgress } from './campaign.ts';

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;
export const PROGRESS_KEY = 'dino-drift.progress.v3';

export function loadProgress(storage: ProgressStorage | null): CampaignProgress {
  if (!storage) return createProgress();
  try {
    return decodeProgress(storage.getItem(PROGRESS_KEY)) ??
      decodeProgress(storage.getItem('dino-drift.progress.v2')) ??
      decodeProgress(storage.getItem('dino-drift.progress.v1'), true) ?? createProgress();
  } catch { return createProgress(); }
}

export function saveProgress(storage: ProgressStorage | null, progress: CampaignProgress): boolean {
  if (!storage) return false;
  try { storage.setItem(PROGRESS_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
