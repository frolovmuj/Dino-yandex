import { grantRewardedCoins, isUnlocked, nextLevelId, purchaseSkin, selectSkin as chooseSkin, settleFinish } from './campaign.ts';
import type { CampaignProgress } from './campaign.ts';
import type { RunRewardBreakdown } from './campaign.ts';
import { addCoins, ECONOMY } from './economy.ts';
import { createGame, startGame } from './simulation.ts';
import type { GameState } from './simulation.ts';
import { getLevel } from '../levels/index.ts';
import type { LevelDefinition, LevelId } from '../levels/types.ts';

export type SessionDependencies = {
  loadLevel(level: LevelDefinition): Promise<void>;
  resetTransientState(): void;
  persist(progress: CampaignProgress): boolean | Promise<boolean>;
  reportError(message: string): void;
};

export type GameSession = {
  readonly state: GameState;
  readonly level: LevelDefinition;
  readonly progress: CampaignProgress;
  readonly loading: boolean;
  readonly lastSaveSucceeded: boolean;
  start(): void;
  returnToMenu(): void;
  selectLevel(id: LevelId): Promise<boolean>;
  nextLevel(): Promise<boolean>;
  completeRun(): RunRewardBreakdown | null;
  collectCheckpointRewards(): number;
  purchaseSkin(id: string): 'purchased' | 'purchased-unsaved' | 'unknown' | 'owned' | 'insufficient';
  selectSkin(id: string): 'selected' | 'unknown';
  grantRewardedCoins(now: number): boolean;
};

export function createSession(
  initialLevel: LevelDefinition,
  initialProgress: CampaignProgress,
  dependencies: SessionDependencies,
): GameSession {
  if (!isUnlocked(initialProgress, initialLevel.id)) {
    throw new Error(`Initial level is locked: ${initialLevel.id}`);
  }

  let currentLevel = initialLevel;
  let currentProgress = initialProgress;
  let currentState = createGame(currentLevel.course);
  let isLoading = false;
  let runCompleted = false;
  let claimedCheckpoints = new Set<number>();
  let runCheckpointCoins = 0;
  let lastSaveSucceeded = true;

  function persistCurrent(): boolean {
    try {
      const result = dependencies.persist(currentProgress);
      if (typeof result !== 'boolean') {
        lastSaveSucceeded = true;
        void result.then(saved => {
          lastSaveSucceeded = saved;
          if (!saved) dependencies.reportError('Изменения действуют в этой сессии, но не удалось сохранить профиль');
        }, () => {
          lastSaveSucceeded = false;
          dependencies.reportError('Изменения действуют в этой сессии, но не удалось сохранить профиль');
        });
        return true;
      }
      if (!result) { lastSaveSucceeded = false; dependencies.reportError('Изменения действуют в этой сессии, но не удалось сохранить профиль'); return false; }
      lastSaveSucceeded = true;
      return true;
    } catch {
      lastSaveSucceeded = false;
      dependencies.reportError('Изменения действуют в этой сессии, но не удалось сохранить профиль');
      return false;
    }
  }

  function collectCheckpointRewards(persist: boolean): number {
    if (currentState.phase !== 'playing' && currentState.phase !== 'finished') return 0;
    const checkpoints = currentLevel.course.checkpoints;
    const reachedZ = currentState.checkpoint ? currentState.respawnZ : currentLevel.course.definition.startZ - 1;
    let collected = 0;
    for (let i = 0; i < checkpoints.length; i++) {
      if (checkpoints[i] <= reachedZ && !claimedCheckpoints.has(i)) {
        claimedCheckpoints.add(i);
        collected += ECONOMY.rewards[currentLevel.id].checkpoint;
      }
    }
    if (collected > 0) {
      currentProgress = { ...currentProgress, coins: addCoins(currentProgress.coins, collected) };
      runCheckpointCoins = addCoins(runCheckpointCoins, collected);
      if (persist) persistCurrent();
    }
    return collected;
  }

  return {
    get state() { return currentState; },
    get level() { return currentLevel; },
    get progress() { return currentProgress; },
    get loading() { return isLoading; },
    get lastSaveSucceeded() { return lastSaveSucceeded; },

    start() {
      if (isLoading || (currentState.phase !== 'ready' && currentState.phase !== 'finished')) return;
      dependencies.resetTransientState();
      startGame(currentState, currentLevel.course);
      runCompleted = false;
      claimedCheckpoints = new Set();
      runCheckpointCoins = 0;
    },

    returnToMenu() {
      if (isLoading) return;
      dependencies.resetTransientState();
      currentState = createGame(currentLevel.course);
      runCompleted = false;
      claimedCheckpoints = new Set();
      runCheckpointCoins = 0;
    },

    async selectLevel(id) {
      if (isLoading || (currentState.phase !== 'ready' && currentState.phase !== 'finished')) return false;
      if (!isUnlocked(currentProgress, id)) return false;

      const targetLevel = getLevel(id);
      dependencies.resetTransientState();
      if (targetLevel.id === currentLevel.id) {
        currentState = createGame(targetLevel.course);
        runCompleted = false;
        claimedCheckpoints = new Set();
        runCheckpointCoins = 0;
        return true;
      }

      isLoading = true;
      try {
        await dependencies.loadLevel(targetLevel);
        currentLevel = targetLevel;
        currentState = createGame(targetLevel.course);
        runCompleted = false;
        claimedCheckpoints = new Set();
        runCheckpointCoins = 0;
        isLoading = false;
        return true;
      } catch (error) {
        isLoading = false;
        dependencies.reportError(error instanceof Error ? error.message : 'Не удалось загрузить уровень');
        return false;
      }
    },

    async nextLevel() {
      if (isLoading || currentState.phase !== 'finished') return false;
      const id = nextLevelId(currentLevel.id);
      if (id === null) return false;
      return this.selectLevel(id);
    },

    completeRun() {
      if (currentState.phase !== 'finished' || runCompleted) return null;
      runCompleted = true;
      collectCheckpointRewards(false);
      const result = settleFinish(currentProgress, currentLevel.id, currentState.elapsed, currentState.respawns, runCheckpointCoins);
      currentProgress = result.progress;
      persistCurrent();
      return result.rewards;
    },

    collectCheckpointRewards() {
      return collectCheckpointRewards(true);
    },

    purchaseSkin(id) {
      const purchase = purchaseSkin(currentProgress, id);
      if (!purchase.ok) return purchase.reason ?? 'unknown';
      currentProgress = purchase.progress;
      return persistCurrent() ? 'purchased' : 'purchased-unsaved';
    },

    selectSkin(id) {
      const choice = chooseSkin(currentProgress, id);
      if (!choice.ok) return 'unknown';
      if (choice.progress.selectedSkinId === currentProgress.selectedSkinId) return 'selected';
      currentProgress = choice.progress;
      persistCurrent();
      return 'selected';
    },

    grantRewardedCoins(now) {
      const next = grantRewardedCoins(currentProgress, now);
      if (!next) return false;
      currentProgress = next;
      persistCurrent();
      return true;
    },
  };
}
