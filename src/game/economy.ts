import type { LevelId } from '../levels/types.ts';

export const ECONOMY = {
  rewards: {
    desert: { checkpoint: 100, finish: 500, firstFinish: 750, cleanFinish: 250 },
    winter: { checkpoint: 125, finish: 625, firstFinish: 750, cleanFinish: 250 },
  } satisfies Record<LevelId, { checkpoint: number; finish: number; firstFinish: number; cleanFinish: number }>,
  skins: [500, 750, 1000, 1250, 1750, 2250, 3000] as const,
  rewarded: { coins: 250, cooldownMs: 5 * 60 * 1000, placement: 'shop_coins' },
} as const;
export const MAX_COIN_BALANCE = Number.MAX_SAFE_INTEGER;
export function addCoins(balance: number, amount: number): number {
  return Math.min(MAX_COIN_BALANCE, balance + amount);
}

export type SkinId = `skin-${1 | 2 | 3 | 4 | 5 | 6 | 7}`;
export type SkinSelection = 'default' | SkinId;
export const SKIN_IDS: readonly SkinId[] = ECONOMY.skins.map((_, index) => `skin-${index + 1}` as SkinId);
export function skinPrice(id: string): number | null {
  const index = SKIN_IDS.indexOf(id as SkinId);
  return index < 0 ? null : ECONOMY.skins[index];
}
