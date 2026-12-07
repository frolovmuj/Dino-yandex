import { Engine } from '@babylonjs/core/Engines/engine.js';
import type { SkinSelection } from '../game/economy.ts';
import type { Scene } from '@babylonjs/core/scene.js';
import { createGame, type GameState } from '../game/simulation.ts';
import type { LevelDefinition } from '../levels/types.ts';
import { qualitySettings } from './look.ts';
import { createLevelScene, type LevelSceneHandle } from './level-scene.ts';

export type GameView = Readonly<{
  readonly scene: Scene;
  render(state: GameState, thrust: boolean, dt: number): void;
  aimAt(clientX: number, clientY: number): { x: number; z: number } | null;
  resize(): void;
  ready(): Promise<void>;
  loadLevel(level: LevelDefinition): Promise<void>;
  setSkin(id: SkinSelection): void;
  resetRun(): void;
  dispose(): void;
}>;

export function createView(canvas: HTMLCanvasElement, level: LevelDefinition): GameView {
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  const quality = qualitySettings(window.location.search);
  let selectedSkin: SkinSelection = 'default';
  let disposed = false;
  let active: LevelSceneHandle | null = createLevelScene(engine, level, quality);
  let pending: LevelSceneHandle | null = null;
  let loading: Promise<void> | null = null;
  let cancelLoading: ((reason: Error) => void) | null = null;
  const renderFrame = (target: LevelSceneHandle, state: GameState, thrust: boolean, dt: number) => {
    engine.beginFrame();
    try { target.render(state, thrust, dt); }
    finally { engine.endFrame(); }
  };
  const resizeRenderer = () => {
    if (disposed) return;
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, quality.renderScaleCap)); engine.resize();
  };
  resizeRenderer();
  const aimAt = (clientX: number, clientY: number) => active?.aimAt(clientX, clientY) ?? null;
  const loadLevel = (next: LevelDefinition): Promise<void> => {
    if (disposed) return Promise.reject(new Error('Cannot load a level into a disposed view.'));
    if (loading) return loading;
    let candidate: LevelSceneHandle;
    try { candidate = createLevelScene(engine, next, quality); }
    catch (error) { return Promise.reject(error); }
    pending = candidate;
    let cancel!: (reason: Error) => void;
    const cancelled = new Promise<never>((_resolve, reject) => { cancel = reject; });
    cancelLoading = cancel;
    let ready: Promise<void>;
    try {
      candidate.setSkin(selectedSkin);
      candidate.resetRun();
      renderFrame(candidate, createGame(next.course), false, 0);
      ready = candidate.ready();
    } catch (error) {
      candidate.dispose();
      if (pending === candidate) pending = null;
      if (cancelLoading === cancel) cancelLoading = null;
      return Promise.reject(error);
    }
    let task!: Promise<void>;
    task = (async () => {
      try {
        await Promise.race([ready, cancelled]);
        if (disposed) throw new Error('View was disposed while a level was loading.');
        const previous = active; active = candidate; pending = null;
        previous?.dispose();
      } catch (error) {
        if (active !== candidate) candidate.dispose();
        if (pending === candidate) pending = null;
        throw error;
      } finally {
        if (loading === task) loading = null;
        if (cancelLoading === cancel) cancelLoading = null;
      }
    })();
    loading = task;
    return task;
  };
  return {
    get scene() {
      if (!active) throw new Error('The view has no active level scene.');
      return active.scene;
    },
    render(state, thrust, dt) { if (!disposed && active) renderFrame(active, state, thrust, dt); },
    aimAt,
    resize: resizeRenderer,
    ready() { return active?.ready() ?? Promise.reject(new Error('The view has no active level scene.')); },
    loadLevel,
    setSkin(id) { selectedSkin = id; active?.setSkin(id); pending?.setSkin(id); },
    resetRun() { active?.resetRun(); },
    dispose() {
      if (disposed) return;
      disposed = true; cancelLoading?.(new Error('View was disposed while a level was loading.'));
      pending?.dispose(); pending = null; active?.dispose(); active = null; engine.dispose();
    },
  };
}
