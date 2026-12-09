import type { LevelId } from '../levels/types.ts';
import { addCoins, ECONOMY, SKIN_IDS, skinPrice } from './economy.ts';
import type { SkinId, SkinSelection } from './economy.ts';

export type LevelResult = { completed: boolean; bestTime: number | null; courseRevision: 3 | 4 };
export type CampaignProgress = {
  version: 4;
  levels: Record<LevelId, LevelResult>;
  coins: number;
  ownedSkins: SkinId[];
  selectedSkinId: SkinSelection;
  firstFinishClaimed: Record<LevelId, boolean>;
  adRewardAvailableAt: number;
};
export type RunRewardBreakdown = { checkpoint: number; finish: number; firstFinish: number; cleanFinish: number };

export const COURSE_REVISIONS = { desert: 3, winter: 4 } as const;
export function createProgress(): CampaignProgress {
  return { version: 4, levels: {
    desert: { completed: false, bestTime: null, courseRevision: 3 },
    winter: { completed: false, bestTime: null, courseRevision: 4 },
  }, coins: 0, ownedSkins: [], selectedSkinId: 'default', firstFinishClaimed: { desert: false, winter: false }, adRewardAvailableAt: 0 };
}
export function isUnlocked(progress: CampaignProgress, id: string): id is LevelId {
  return id === 'desert' || (id === 'winter' && progress.levels.desert.completed);
}

export function recordFinish(progress: CampaignProgress, id: LevelId, elapsed: number): CampaignProgress {
  if (!isUnlocked(progress, id)) throw new Error(`Level is locked: ${id}`);
  if (!Number.isFinite(elapsed) || elapsed <= 0) throw new Error('Finish time must be finite and greater than zero');
  const previousBest = progress.levels[id].bestTime;
  return { ...progress, levels: { ...progress.levels, [id]: {
    completed: true, courseRevision: COURSE_REVISIONS[id],
    bestTime: previousBest === null ? elapsed : Math.min(previousBest, elapsed),
  } } };
}

export function settleFinish(progress: CampaignProgress, id: LevelId, elapsed: number, respawns: number, checkpointReward: number): { progress: CampaignProgress; rewards: RunRewardBreakdown } {
  const firstFinish = progress.firstFinishClaimed[id] ? 0 : ECONOMY.rewards[id].firstFinish;
  const cleanFinish = respawns === 0 ? ECONOMY.rewards[id].cleanFinish : 0;
  const rewards = { checkpoint: checkpointReward, finish: ECONOMY.rewards[id].finish, firstFinish, cleanFinish };
  const next = recordFinish(progress, id, elapsed);
  next.coins = addCoins(next.coins, rewards.finish + rewards.firstFinish + rewards.cleanFinish);
  next.firstFinishClaimed = { ...next.firstFinishClaimed, [id]: true };
  return { progress: next, rewards };
}

export function purchaseSkin(progress: CampaignProgress, id: string): { progress: CampaignProgress; ok: boolean; reason?: 'unknown' | 'owned' | 'insufficient' } {
  const price = skinPrice(id);
  if (price === null) return { progress, ok: false, reason: 'unknown' };
  if (progress.ownedSkins.includes(id as SkinId)) return { progress, ok: false, reason: 'owned' };
  if (progress.coins < price) return { progress, ok: false, reason: 'insufficient' };
  return { progress: { ...progress, coins: progress.coins - price, ownedSkins: [...progress.ownedSkins, id as SkinId], selectedSkinId: id as SkinId }, ok: true };
}

export function selectSkin(progress: CampaignProgress, id: string): { progress: CampaignProgress; ok: boolean } {
  if (id !== 'default' && !progress.ownedSkins.includes(id as SkinId)) return { progress, ok: false };
  return { progress: { ...progress, selectedSkinId: id as SkinSelection }, ok: true };
}

export function grantRewardedCoins(progress: CampaignProgress, now: number): CampaignProgress | null {
  if (!Number.isSafeInteger(now) || now < 0 || now > Number.MAX_SAFE_INTEGER - ECONOMY.rewarded.cooldownMs || now < progress.adRewardAvailableAt) return null;
  return { ...progress, coins: addCoins(progress.coins, ECONOMY.rewarded.coins),
    adRewardAvailableAt: now + ECONOMY.rewarded.cooldownMs };
}

export function nextLevelId(id: LevelId): LevelId | null { return id === 'desert' ? 'winter' : null; }
function isObject(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
const validBalance = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** Decode current v4 profiles and campaign-only v1/v2/v3 progress. */
export function decodeProgress(raw: string | null, legacy = false): CampaignProgress | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !isObject(parsed.levels)) return null;
    if (legacy && parsed.version !== 1) return null;
    const version = parsed.version;
    if (version !== 1 && version !== 2 && version !== 3 && version !== 4) return null;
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
      const keepTime = version === 3 && revision === COURSE_REVISIONS[id] || version === 4 && revision === COURSE_REVISIONS[id] ||
        version === 2 && (revision === 2 || revision === 3) && id === 'desert';
      result.levels[id] = { completed: value.completed,
        bestTime: keepTime ? value.bestTime as number | null : null, courseRevision: COURSE_REVISIONS[id] };
      // Legacy completions count as having received the first-finish bonus; no retroactive coins.
      result.firstFinishClaimed[id] = version < 4 ? value.completed : false;
    }
    if (version === 4) {
      if (!validBalance(parsed.coins) || !Array.isArray(parsed.ownedSkins) || !isObject(parsed.firstFinishClaimed)) return null;
      const owned = parsed.ownedSkins;
      if (owned.some(id => typeof id !== 'string' || !SKIN_IDS.includes(id as SkinId)) || new Set(owned).size !== owned.length) return null;
      const claimedFlags = parsed.firstFinishClaimed as Record<string, unknown>;
      for (const id of ['desert', 'winter'] as const) if (typeof claimedFlags[id] !== 'boolean') return null;
      result.coins = parsed.coins;
      result.ownedSkins = [...owned] as SkinId[];
      result.firstFinishClaimed = { desert: claimedFlags.desert as boolean, winter: claimedFlags.winter as boolean };
      const selected = parsed.selectedSkinId ?? 'default';
      if (selected !== 'default' && (typeof selected !== 'string' || !SKIN_IDS.includes(selected as SkinId) || !result.ownedSkins.includes(selected as SkinId))) return null;
      const availableAt = parsed.adRewardAvailableAt ?? 0;
      if (!Number.isSafeInteger(availableAt) || (availableAt as number) < 0) return null;
      result.selectedSkinId = selected as SkinSelection;
      result.adRewardAvailableAt = availableAt as number;
    }
    return result;
  } catch { return null; }
}
export function parseProgress(raw: string | null): CampaignProgress { return decodeProgress(raw) ?? decodeProgress(raw, true) ?? createProgress(); }
