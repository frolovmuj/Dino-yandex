import { isUnlocked, nextLevelId, recordFinish } from './campaign.ts';
import type { CampaignProgress } from './campaign.ts';
import { createGame, startGame } from './simulation.ts';
import type { GameState } from './simulation.ts';
import { getLevel } from '../levels/index.ts';
import type { LevelDefinition, LevelId } from '../levels/types.ts';

export type SessionDependencies = {
  loadLevel(level: LevelDefinition): Promise<void>;
  resetTransientState(): void;
  persist(progress: CampaignProgress): boolean;
  reportError(message: string): void;
};

export type GameSession = {
  readonly state: GameState;
  readonly level: LevelDefinition;
  readonly progress: CampaignProgress;
  readonly loading: boolean;
  start(): void;
  returnToMenu(): void;
  selectLevel(id: LevelId): Promise<boolean>;
  nextLevel(): Promise<boolean>;
  completeRun(): void;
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

  return {
    get state() { return currentState; },
    get level() { return currentLevel; },
    get progress() { return currentProgress; },
    get loading() { return isLoading; },

    start() {
      if (isLoading || (currentState.phase !== 'ready' && currentState.phase !== 'finished')) return;
      dependencies.resetTransientState();
      startGame(currentState, currentLevel.course);
      runCompleted = false;
    },

    returnToMenu() {
      if (isLoading) return;
      dependencies.resetTransientState();
      currentState = createGame(currentLevel.course);
      runCompleted = false;
    },

    async selectLevel(id) {
      if (isLoading || (currentState.phase !== 'ready' && currentState.phase !== 'finished')) return false;
      if (!isUnlocked(currentProgress, id)) return false;

      const targetLevel = getLevel(id);
      dependencies.resetTransientState();
      if (targetLevel.id === currentLevel.id) {
        currentState = createGame(targetLevel.course);
        runCompleted = false;
        return true;
      }

      isLoading = true;
      try {
        await dependencies.loadLevel(targetLevel);
        currentLevel = targetLevel;
        currentState = createGame(targetLevel.course);
        runCompleted = false;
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
      if (currentState.phase !== 'finished' || runCompleted) return;
      runCompleted = true;
      currentProgress = recordFinish(currentProgress, currentLevel.id, currentState.elapsed);
      try {
        if (!dependencies.persist(currentProgress)) {
          dependencies.reportError('Прогресс открыт, но не удалось сохранить его в этом браузере');
        }
      } catch {
        dependencies.reportError('Прогресс открыт, но не удалось сохранить его в этом браузере');
      }
    },
  };
}
