import type { GameState } from '../game/simulation.ts';
import type { CourseRuntime } from '../levels/types.ts';

export const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const whole = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${whole}.${Math.floor((seconds % 1) * 10)}`;
};

export function createHud(root: Document = document) {
  const element = (id: string) => root.getElementById(id)!;
  const timer = element('timer'), thrustButton = element('thrust');
  const routeFill = element('route-fill'), routeDino = element('route-dino'), routeMeter = element('route-progress');
  const text = (node: Node, next: string) => { if (node.textContent !== next) node.textContent = next; };
  const attribute = (node: HTMLElement, name: string, next: string) => {
    if (node.getAttribute(name) !== next) node.setAttribute(name, next);
  };
  let lastTextUpdate = -Infinity, previousPhase = '', previousFirePhase = '', previousProgress = -1;
  return {
    update(state: GameState, course: CourseRuntime, now: number) {
      // Route movement stays smooth; unchanged values never mutate the DOM.
      const { startZ, finishZ } = course.definition;
      const progress = Math.max(0, Math.min(100, (state.z - startZ) / (finishZ - startZ) * 100));
      if (progress !== previousProgress) {
        previousProgress = progress; routeFill.style.width = `${progress}%`; routeDino.style.left = `${progress}%`;
      }
      if (now - lastTextUpdate < 50 && previousPhase === state.phase && previousFirePhase === state.fire.phase) return;
      lastTextUpdate = now; previousPhase = state.phase; previousFirePhase = state.fire.phase;
      text(timer, formatTime(state.elapsed));
      attribute(routeMeter, 'aria-valuenow', String(Math.round(progress)));
      // Keep touch feedback even though the separate heat panel is gone.
      const locked = state.fire.phase !== 'ready';
      if (thrustButton.classList.contains('locked') !== locked) thrustButton.classList.toggle('locked', locked);
      attribute(thrustButton, 'aria-disabled', String(locked));
    },
  };
}
