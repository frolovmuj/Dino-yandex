import './design-tokens.css';
import './style.css';
import { pauseGame, resumeGame, returnToCheckpoint, stepGame, FIXED_STEP } from './game/simulation';
import type { GameState } from './game/simulation';
import { DESERT_LEVEL } from './levels';
import type { CourseRuntime, LevelId } from './levels/types';
import { createView } from './scene/view';
import { createInput } from './input';
import { createAudio } from './audio';
import { createSession } from './game/session';
import { loadProgress, saveProgress } from './game/progress-storage';
import type { CampaignProgress } from './game/campaign';
import { mountLevelPicker, renderLevelHud } from './ui/levels';
import { FIRE_SECONDS, COOLING_SECONDS } from './game/fire';

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const whole = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${whole}.${Math.floor((seconds % 1) * 10)}`;
};

function runStatus(state: GameState, course: CourseRuntime, thrust: boolean, speed: number) {
  if (state.phase === 'ready') return 'Готов к приключению';
  if (state.phase === 'paused') return 'Небольшая передышка';
  if (state.phase === 'finished') return 'Финиш!';
  if (state.crashTime !== null) return 'Дино лопнул о шипастый камень!';
  if (state.fallTime !== null) return 'Плот падает!';
  if (state.fire.phase === 'penalty') return 'Перегрев — ждём пепел';
  const wind = course.windAt(state.z);
  if (Math.abs(wind) > 0.1) return wind > 0 ? 'Ветер сносит вправо →' : '← Ветер сносит влево';
  if (thrust) return 'Огненный дино-вперёд!';
  if (speed <= course.definition.currentSpeed + 0.15 && state.vz > 0) return 'Течение несёт плот';
  return speed > 0.5 ? 'Плывём по инерции' : 'Выдохни немного огня';
}

async function boot() {
  try {
    const canvas = element<HTMLCanvasElement>('game');
    let storage: Storage | null = null;
    try { storage = window.localStorage; } catch { /* Private browsing may deny storage access. */ }
    const progress = loadProgress(storage);
    const view = createView(canvas, DESERT_LEVEL), input = createInput(canvas, view.aimAt), audio = createAudio();
    let accumulator = 0, lastFrame = performance.now(), toastUntil = 0, bumpCooldown = 0;
    let bootReady = false;
    const toast = (message: string) => {
      element('toast').textContent = message;
      element('toast').classList.add('visible');
      toastUntil = performance.now() + 3000;
    };
    const resetTransientState = () => {
      input.clear(true); audio.suspend(); accumulator = 0; lastFrame = performance.now(); toastUntil = 0; bumpCooldown = 0;
      element('toast').classList.remove('visible'); view.resetRun();
    };
    const session = createSession(DESERT_LEVEL, progress, {
      loadLevel: level => view.loadLevel(level),
      resetTransientState,
      persist: (next: CampaignProgress) => saveProgress(storage, next),
      reportError: toast,
    });
    // Test-only browser checks inject this binding into a routed Vite response.
    const picker = mountLevelPicker(element('level-picker'), id => { void selectLevel(id); });
    const loading = element('loading');
    const loadingTitle = loading.querySelector('strong')!;
    const defaultLoadingTitle = loadingTitle.textContent ?? 'Собираем плот…';

    function syncPhase() {
      const state = session.state, level = session.level;
      document.body.dataset.phase = state.phase;
      element('intro').hidden = state.phase !== 'ready';
      element('pause-overlay').hidden = state.phase !== 'paused';
      element('finish-overlay').hidden = state.phase !== 'finished';
      element<HTMLButtonElement>('pause').disabled = state.phase !== 'playing' && state.phase !== 'paused';
      element<HTMLButtonElement>('respawn').disabled = state.phase !== 'playing';
      element<HTMLButtonElement>('start').disabled = session.loading;
      for (const id of ['next-level', 'restart-finished', 'finish-menu']) element<HTMLButtonElement>(id).disabled = session.loading;
      loadingTitle.textContent = session.loading ? 'Готовим новый маршрут…' : defaultLoadingTitle;
      loading.hidden = bootReady && !session.loading;
      element('checkpoint-label').classList.toggle('reached', state.checkpoint);
      renderLevelHud(level, state.checkpoint ? state.respawnZ : level.course.definition.startZ);
      picker.update(session.progress, level.id, session.loading);
      const next = level.id !== 'winter';
      element<HTMLButtonElement>('next-level').hidden = state.phase !== 'finished' || !next;
      element('campaign-complete').hidden = state.phase !== 'finished' || next;
      if (state.phase === 'finished') {
        element('finish-time').textContent = formatTime(state.elapsed);
        element('finish-respawns').textContent = state.respawns ? `Возвращений к точке: ${state.respawns}` : 'Чистый заплыв — без возвращений!';
      }
    }
    function start() {
      session.start();
      if (session.state.phase === 'playing') audio.unlock();
      syncPhase();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    function pause() {
      const state = session.state;
      input.clear(); pauseGame(state); accumulator = 0; audio.suspend(); syncPhase();
    }
    function resume() {
      audio.unlock(); input.clear(); resumeGame(session.state); accumulator = 0; lastFrame = performance.now(); syncPhase();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    function returnToMenu() {
      session.returnToMenu(); syncPhase();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    async function transition(task: Promise<boolean>) {
      syncPhase();
      const selected = await task;
      if (selected) { input.clear(true); view.resetRun(); }
      syncPhase();
    }
    function selectLevel(id: LevelId) { void transition(session.selectLevel(id)); }
    function nextLevel() { void transition(session.nextLevel()); }

    for (const id of ['start', 'restart-finished']) element(id).addEventListener('click', start);
    element('resume').addEventListener('click', resume);
    element('back-to-menu').addEventListener('click', returnToMenu);
    element('finish-menu').addEventListener('click', returnToMenu);
    element('next-level').addEventListener('click', nextLevel);
    element('pause').addEventListener('click', () => session.state.phase === 'paused' ? resume() : pause());
    for (const action of document.querySelectorAll<HTMLButtonElement>('.placeholder-action')) {
      action.addEventListener('click', () => toast(action.dataset.message ?? 'Эта возможность скоро появится.'));
    }
    element('settings').addEventListener('click', () => toast('Настройки игры скоро появятся.'));
    element('about').addEventListener('click', () => toast('DINO DRIFT — маленький дино, большое плавание!'));
    element('music').addEventListener('click', () => toast('Музыка появится в одной из следующих версий.'));
    element('exit').addEventListener('click', () => toast('Чтобы выйти, закрой эту вкладку.'));
    element('solo-mode').addEventListener('click', () => toast('Выбран одиночный заплыв.'));
    element('respawn').addEventListener('click', () => {
      const state = session.state, level = session.level;
      if (state.phase !== 'playing' || session.loading) return;
      input.clear(true); returnToCheckpoint(state, level.course); accumulator = 0; audio.effect('respawn');
      toast(state.checkpoint ? 'Снова у контрольной точки. Попробуем ещё!' : 'Плот вернулся к старту.');
    });
    element('mute').addEventListener('click', () => {
      const muted = audio.mute(), button = element('mute');
      button.dataset.muted = String(muted);
      button.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
      button.title = muted ? 'Включить звук' : 'Выключить звук';
      button.setAttribute('aria-pressed', String(muted));
    });
    window.addEventListener('keydown', e => {
      const phase = session.state.phase;
      if (e.code === 'Escape' && !e.repeat) { if (phase === 'playing') pause(); else if (phase === 'paused') resume(); }
    });
    window.addEventListener('blur', () => { if (session.state.phase === 'playing') pause(); });
    window.addEventListener('pointercancel', () => { if (session.state.phase === 'playing') pause(); else input.clear(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && session.state.phase === 'playing') pause(); });
    window.addEventListener('resize', () => view.resize());
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (session.state.phase === 'playing') pause(); toast('Графика приостановлена. Обнови страницу, если изображение не вернётся.'); });
    syncPhase();

    function frame(now: number) {
      const state = session.state, level = session.level;
      const dt = Math.min(0.075, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
      const controls = input.read();
      if (!session.loading && state.phase === 'playing') {
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
          const oldRespawns = state.respawns, oldEvent = state.eventId;
          const wasFalling = state.fallTime !== null;
          const wasCrashing = state.crashTime !== null;
          const oldFirePhase = state.fire.phase, oldAsh = state.fire.ashId;
          stepGame(state, controls, FIXED_STEP, level.course); accumulator -= FIXED_STEP;
          if (oldFirePhase !== 'penalty' && state.fire.phase === 'penalty') { toast('Перегрев! Секунда передышки — сейчас будет пепел.'); audio.effect('overheat'); }
          if (state.fire.ashId !== oldAsh) { toast('Апчхи! Штраф окончен — огонь восстанавливается.'); audio.effect('ash'); }
          if (state.eventId !== oldEvent && state.lastEvent === 'checkpoint') {
            toast('Флаг пройден! При падении плот вернётся сюда.'); audio.effect('checkpoint'); syncPhase();
          }
          if (state.eventId !== oldEvent && state.lastEvent === 'rock-hit') {
            toast('Острые камни взрывают дино!'); audio.effect('bump');
          }
          if (oldRespawns !== state.respawns) {
            input.clear(true); accumulator = 0; audio.effect('respawn');
            const cause = wasFalling ? 'Плот сорвался в пропасть.' : wasCrashing ? 'Дино взорвался о шипастый камень.' : 'Плот задел крутилку.';
            toast(cause + (state.checkpoint ? ' Возврат к флагу.' : ' Возврат к старту.')); break;
          }
          if (state.eventId !== oldEvent && state.lastEvent === 'bump' && now > bumpCooldown) { audio.effect('bump'); bumpCooldown = now + 250; }
          if (state.lastEvent === 'finish') {
            session.completeRun(); input.clear(); accumulator = 0; audio.effect('finish'); syncPhase(); break;
          }
        }
      } else accumulator = 0;
      const actualThrust = !session.loading && state.phase === 'playing' && input.read().thrust && state.fire.burning;
      const velocity = Math.hypot(state.vx, state.vz);
      audio.update(actualThrust, state.fire.intensity);
      view.render(state, actualThrust, dt);
      element('timer').textContent = formatTime(state.elapsed);
      element('speed').innerHTML = `${velocity.toFixed(1)} <small>м/с</small>`;
      element('status').textContent = runStatus(state, level.course, actualThrust, velocity);
      const heat = Math.round(state.fire.heat * 100);
      const mode = state.fire.phase === 'ready' ? actualThrust ? 'burning' : heat > 0 ? 'cooling' : 'ready' : state.fire.phase;
      element('fire-panel').dataset.mode = mode;
      element('fire-fill').style.transform = `scaleX(${state.fire.heat})`;
      element('fire-meter').setAttribute('aria-valuenow', String(heat));
      element('fire-value').textContent = `${heat}%`;
      element('fire-label').textContent = state.fire.phase === 'penalty' ? 'ПЕРЕГРЕВ' : 'ЖАР ДИНО';
      element('fire-state').textContent = state.fire.phase === 'penalty' ? `Пепел через ${state.fire.penaltyRemaining.toFixed(1)} с` : state.fire.releaseRequired ? 'Отпусти и нажми огонь снова' : !actualThrust && heat > 0 ? `Восстановится за ${(state.fire.heat * COOLING_SECONDS).toFixed(1)} с · огонь доступен` : `Запас огня · ${((1 - state.fire.heat) * FIRE_SECONDS).toFixed(1)} с`;
      element('thrust').classList.toggle('locked', state.fire.phase !== 'ready');
      element('thrust').setAttribute('aria-disabled', String(state.fire.phase !== 'ready'));
      const { startZ, finishZ } = level.course.definition;
      const progressNow = Math.max(0, Math.min(100, (state.z - startZ) / (finishZ - startZ) * 100));
      element('route-fill').style.width = `${progressNow}%`; element('route-dino').style.left = `${progressNow}%`;
      if (toastUntil && now > toastUntil) { element('toast').classList.remove('visible'); toastUntil = 0; }
      requestAnimationFrame(frame);
    }
    view.render(session.state, false, 1 / 60);
    await view.ready();
    view.render(session.state, false, 1 / 60);
    lastFrame = performance.now();
    bootReady = true; syncPhase(); requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    element('loading').innerHTML = '<strong>Не удалось запустить 3D сцену</strong><span>Попробуй обновить страницу или открыть игру в браузере с поддержкой WebGL.</span>';
  }
}
void boot();
