import { createProgress, decodeProgress } from '../game/campaign.ts';
import type { CampaignProgress } from '../game/campaign.ts';
import { PROFILE_KEY } from '../game/progress-storage.ts';

export const LEGACY_PROFILE_KEYS = ['dino-drift.progress.v3', 'dino-drift.progress.v2', 'dino-drift.progress.v1'] as const;
export const PROFILE_READ_KEYS = [PROFILE_KEY, ...LEGACY_PROFILE_KEYS] as const;
export type ProfileStoreMode = 'bridge' | 'offline' | 'session-only';
export interface BridgeStorageApi {
  get(keys: string[], tryParseJson?: boolean): Promise<unknown>;
  set(keys: string[], values: unknown[]): Promise<void>;
  flush?(): Promise<void>;
}
export type ProfileStoreLoad = { profile: CampaignProgress; mode: ProfileStoreMode; message: string | null };

function getValue(batch: unknown, key: string): unknown {
  const index = PROFILE_READ_KEYS.indexOf(key as typeof PROFILE_READ_KEYS[number]);
  if (Array.isArray(batch)) return batch[index];
  if (typeof batch === 'object' && batch !== null) return (batch as Record<string, unknown>)[key];
  return undefined;
}
function decodeValue(value: unknown, legacy = false): CampaignProgress | null {
  if (typeof value === 'string') return decodeProgress(value, legacy);
  if (typeof value === 'object' && value !== null) {
    try { return decodeProgress(JSON.stringify(value), legacy); } catch { return null; }
  }
  return null;
}
function readLocal(storage: Storage | null): CampaignProgress {
  if (!storage) return createProgress();
  try {
    for (const key of PROFILE_READ_KEYS) {
      const decoded = decodeProgress(storage.getItem(key), key.endsWith('.v1'));
      if (decoded) return decoded;
    }
  } catch { /* Storage may be blocked by the browser. */ }
  return createProgress();
}

/** Uses Bridge cloud storage as the authority; localStorage is only an offline/dev fallback or one-time legacy source. */
export function createProfileStore(bridgeStorage: BridgeStorageApi | null, localStorage: Storage | null) {
  let mode: ProfileStoreMode = bridgeStorage ? 'bridge' : 'offline';
  let writeTail: Promise<void> = Promise.resolve();
  let loaded = false;

  async function persistBridgeSnapshot(serialized: string): Promise<boolean> {
    const write = writeTail.then(() => bridgeStorage!.set([PROFILE_KEY], [serialized]));
    writeTail = write.then(() => undefined, () => undefined);
    try { await write; return true; } catch { return false; }
  }

  return {
    get mode() { return mode; },
    async load(): Promise<ProfileStoreLoad> {
      if (loaded) throw new Error('Profile store can only be loaded once.');
      loaded = true;
      if (!bridgeStorage) {
        mode = 'offline';
        return { profile: readLocal(localStorage), mode, message: null };
      }
      let batch: unknown;
      try {
        // Read the current profile and every supported legacy key in one Bridge request.
        batch = await bridgeStorage.get([...PROFILE_READ_KEYS], false);
      } catch {
        // Never write defaults back after a cloud read failure; that could overwrite a recoverable save.
        mode = 'session-only';
        return { profile: readLocal(localStorage), mode, message: 'Не удалось загрузить облачный профиль. Изменения доступны только до закрытия этой сессии.' };
      }
      const current = decodeValue(getValue(batch, PROFILE_KEY));
      if (current) return { profile: current, mode, message: null };

      let migrated: CampaignProgress | null = null;
      for (const key of LEGACY_PROFILE_KEYS) {
        migrated = decodeValue(getValue(batch, key), key.endsWith('.v1'));
        if (migrated) break;
      }
      let shouldWriteMigration = migrated !== null;
      if (!migrated) {
        // A legacy browser save may predate Bridge storage; read it only during this migration path.
        const local = readLocal(localStorage);
        const isEmpty = JSON.stringify(local) === JSON.stringify(createProgress());
        migrated = local;
        shouldWriteMigration = !isEmpty;
      }
      const profile = migrated ?? createProgress();
      const wrote = shouldWriteMigration ? await persistBridgeSnapshot(JSON.stringify(profile)) : true;
      return { profile, mode, message: wrote ? null : 'Не удалось сохранить переносимый профиль в облаке. Прогресс действует в этой сессии.' };
    },
    persist(profile: CampaignProgress): boolean | Promise<boolean> {
      if (!loaded) return false;
      const serialized = JSON.stringify(profile);
      if (mode === 'bridge') return persistBridgeSnapshot(serialized);
      if (mode === 'session-only') return false;
      if (!localStorage) return false;
      try { localStorage.setItem(PROFILE_KEY, serialized); return true; } catch { return false; }
    },
    async flush(): Promise<void> {
      await writeTail;
      if (mode === 'bridge' && bridgeStorage?.flush) await bridgeStorage.flush();
    },
  };
}
