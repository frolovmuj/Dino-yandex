export type RewardedState = 'loading' | 'opened' | 'closed' | 'rewarded' | 'failed' | string;
export interface RewardedAdApi {
  readonly isRewardedSupported: boolean;
  on(event: string, listener: (state: RewardedState) => void): void;
  off(event: string, listener: (state: RewardedState) => void): void;
  showRewarded(placement?: string): void | Promise<unknown>;
}
export type RewardedRequestResult = 'started' | 'unsupported' | 'pending' | 'cooldown' | 'failed';
const STATE_EVENT = 'rewarded_state_changed';
const REWARD_TIMEOUT_MS = 90_000;

/** Accepts only a rewarded event after this request has entered loading/opened. */
export function createRewardedAdController(
  api: RewardedAdApi,
  grant: () => boolean,
  isCoolingDown: () => boolean,
  onState: (state: RewardedState) => void = () => {},
) {
  let pending = false;
  let attemptId = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let listener: ((state: RewardedState) => void) | null = null;

  function clearAttempt(id: number) {
    if (!pending || id !== attemptId) return;
    pending = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (listener) { try { api.off(STATE_EVENT, listener); } catch { /* Event listeners are best-effort cleanup. */ } }
    listener = null;
  }

  return {
    get supported() { return api.isRewardedSupported; },
    get pending() { return pending; },
    request(placement: string): RewardedRequestResult {
      if (!api.isRewardedSupported) return 'unsupported';
      if (pending) return 'pending';
      if (isCoolingDown()) return 'cooldown';
      pending = true;
      const id = ++attemptId;
      let activeStateSeen = false, granted = false;
      listener = state => {
        if (!pending || id !== attemptId || granted) return;
        if (state === 'loading' || state === 'opened') { activeStateSeen = true; onState(state); return; }
        if (state === 'rewarded') {
          if (!activeStateSeen) return; // Ignore stale or out-of-order events from another attempt.
          granted = true;
          let wasGranted = false;
          try { wasGranted = grant(); } catch { wasGranted = false; } finally { clearAttempt(id); }
          onState(wasGranted ? 'rewarded' : 'failed');
        } else if (state === 'closed' || state === 'failed') {
          clearAttempt(id);
          onState(state);
        } else onState(state);
      };
      try { api.on(STATE_EVENT, listener); }
      catch { clearAttempt(id); return 'failed'; }
      timer = setTimeout(() => { clearAttempt(id); onState('failed'); }, REWARD_TIMEOUT_MS);
      try {
        const request = api.showRewarded(placement);
        if (request && typeof request.then === 'function') void request.catch(() => {
          if (!pending || id !== attemptId) return;
          clearAttempt(id); onState('failed');
        });
        return 'started';
      } catch {
        clearAttempt(id);
        return 'failed';
      }
    },
    dispose() { if (pending) clearAttempt(attemptId); },
  };
}
