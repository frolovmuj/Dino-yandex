import { createProgress, decodeProgress } from './campaign.ts';
import type { CampaignProgress } from './campaign.ts';

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;
export const PROFILE_KEY = 'dino-drift.profile.v4';
export const PROGRESS_KEY = PROFILE_KEY;

export function loadProgress(storage: ProgressStorage | null): CampaignProgress {
  if (!storage) return createProgress();
  try {
    return decodeProgress(storage.getItem(PROFILE_KEY)) ??
      decodeProgress(storage.getItem('dino-drift.progress.v3')) ??
      decodeProgress(storage.getItem('dino-drift.progress.v2')) ??
      decodeProgress(storage.getItem('dino-drift.progress.v1'), true) ?? createProgress();
  } catch { return createProgress(); }
}

export function saveProgress(storage: ProgressStorage | null, progress: CampaignProgress): boolean {
  if (!storage) return false;
  try { storage.setItem(PROFILE_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
