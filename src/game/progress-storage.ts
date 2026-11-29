import { createProgress, parseProgress } from './campaign.ts';
import type { CampaignProgress } from './campaign.ts';

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;
export const PROGRESS_KEY = 'dino-drift.progress.v1';

export function loadProgress(storage: ProgressStorage | null): CampaignProgress {
  if (!storage) return createProgress();
  try {
    return parseProgress(storage.getItem(PROGRESS_KEY));
  } catch {
    return createProgress();
  }
}

export function saveProgress(
  storage: ProgressStorage | null,
  progress: CampaignProgress,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
