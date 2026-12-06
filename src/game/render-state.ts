import { FIXED_STEP, type GameState } from './simulation.ts';

// Physics stays at 120 Hz. Render between its last two ticks instead of showing
// 0/1/2 whole ticks per display frame (particularly visible on 90/144 Hz screens).
export function createRenderState() {
  let previous: Pick<GameState, 'x' | 'z' | 'elapsed' | 'fallTime' | 'crashTime' | 'respawns' | 'levelId' | 'phase'> | null = null;
  let output: GameState | null = null;
  return {
    capture(state: GameState) {
      previous ??= { ...state };
      previous.x = state.x; previous.z = state.z; previous.elapsed = state.elapsed;
      previous.fallTime = state.fallTime; previous.crashTime = state.crashTime;
      previous.respawns = state.respawns; previous.levelId = state.levelId; previous.phase = state.phase;
    },
    reset() { previous = null; },
    sample(state: GameState, accumulator: number): GameState {
      output ??= { ...state };
      Object.assign(output, state);
      if (!previous || state.phase !== 'playing' || previous.phase !== state.phase ||
        previous.respawns !== state.respawns || previous.levelId !== state.levelId ||
        state.elapsed < previous.elapsed || state.elapsed - previous.elapsed > FIXED_STEP * 1.01 ||
        (previous.crashTime === null) !== (state.crashTime === null) ||
        (previous.fallTime === null) !== (state.fallTime === null)) return output;
      const alpha = Math.max(0, Math.min(1, accumulator / FIXED_STEP));
      output.x = previous.x + (state.x - previous.x) * alpha;
      output.z = previous.z + (state.z - previous.z) * alpha;
      output.elapsed = previous.elapsed + (state.elapsed - previous.elapsed) * alpha;
      if (previous.fallTime !== null && state.fallTime !== null) output.fallTime = previous.fallTime + (state.fallTime - previous.fallTime) * alpha;
      if (previous.crashTime !== null && state.crashTime !== null) output.crashTime = previous.crashTime + (state.crashTime - previous.crashTime) * alpha;
      return output;
    },
  };
}
