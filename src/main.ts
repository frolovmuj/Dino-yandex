import './style.css';
import { createGame, startGame, pauseGame, resumeGame, returnToCheckpoint, stepGame, FIXED_STEP } from './game/simulation';
import { START_Z, FINISH_Z } from './game/course';
import { createView } from './scene/view';
import { createInput } from './input';
import { createAudio } from './audio';
import { FIRE_SECONDS, COOLING_SECONDS } from './game/fire';

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const whole = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${whole}.${Math.floor((seconds % 1) * 10)}`;
};

async function boot() {
try {
  const canvas = element<HTMLCanvasElement>('game');
  const view = createView(canvas), input = createInput(canvas, view.aimAt), audio = createAudio();
  const state = createGame();
  const timer = element('timer'), speed = element('speed'), status = element('status');
  const intro = element('intro'), paused = element('pause-overlay'), finish = element('finish-overlay');
  let accumulator = 0, lastFrame = performance.now(), toastUntil = 0, bumpCooldown = 0;
  const toast = (message: string) => { element('toast').textContent = message; element('toast').classList.add('visible'); toastUntil = performance.now() + 3000; };
  function syncPhase() {
    document.body.dataset.phase = state.phase;
    intro.hidden = state.phase !== 'ready'; paused.hidden = state.phase !== 'paused'; finish.hidden = state.phase !== 'finished';
    element<HTMLButtonElement>('pause').disabled = state.phase !== 'playing' && state.phase !== 'paused';
    element<HTMLButtonElement>('respawn').disabled = state.phase !== 'playing';
    element('checkpoint-label').classList.toggle('reached', state.checkpoint);
    if (state.phase === 'finished') {
      element('finish-time').textContent = formatTime(state.elapsed);
      element('finish-respawns').textContent = state.respawns ? `Возвращений к точке: ${state.respawns}` : 'Чистый заплыв — без возвращений!';
    }
  }
  function start() {
    audio.unlock(); input.clear(true); startGame(state); accumulator = 0; syncPhase();
    element('toast').classList.remove('visible'); toastUntil = 0;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function pause() {
    input.clear(); pauseGame(state); accumulator = 0; audio.suspend(); syncPhase();
  }
  function resume() {
    audio.unlock(); input.clear(); resumeGame(state); accumulator = 0; lastFrame = performance.now(); syncPhase();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  for (const id of ['start', 'restart-paused', 'restart-finished']) element(id).addEventListener('click', start);
  element('resume').addEventListener('click', resume);
  element('pause').addEventListener('click', () => state.phase === 'paused' ? resume() : pause());
  element('respawn').addEventListener('click', () => {
    if (state.phase !== 'playing') return;
    input.clear(true); returnToCheckpoint(state); accumulator = 0; audio.effect('respawn');
    toast(state.checkpoint ? 'Снова у контрольной точки. Попробуем ещё!' : 'Плот вернулся к старту.');
  });
  element('mute').addEventListener('click', () => {
    const muted = audio.mute(); element('mute').textContent = muted ? '♪̸' : '♫';
    element('mute').setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
    element('mute').title = muted ? 'Включить звук' : 'Выключить звук';
    element('mute').setAttribute('aria-pressed', String(muted));
  });
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape' && !e.repeat) { if (state.phase === 'playing') pause(); else if (state.phase === 'paused') resume(); }
  });
  window.addEventListener('blur', pause);
  window.addEventListener('pointercancel', () => { if (state.phase === 'playing') pause(); else input.clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('resize', () => view.resize());
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); toast('Графика приостановлена. Обнови страницу, если изображение не вернётся.'); });
  syncPhase();
  function frame(now: number) {
    const dt = Math.min(0.075, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
    const controls = input.read();
    if (state.phase === 'playing') {
      accumulator += dt;
      while (accumulator >= FIXED_STEP) {
        const oldCheckpoint = state.checkpoint, oldRespawns = state.respawns, oldEvent = state.eventId;
        const oldFirePhase = state.fire.phase, oldAsh = state.fire.ashId;
        stepGame(state, controls, FIXED_STEP); accumulator -= FIXED_STEP;
        if (oldFirePhase !== 'penalty' && state.fire.phase === 'penalty') { toast('Перегрев! Секунда передышки — сейчас будет пепел.'); audio.effect('overheat'); }
        if (state.fire.ashId !== oldAsh) { toast('Апчхи! Пепел вылетел — теперь остываем.'); audio.effect('ash'); }
        if (!oldCheckpoint && state.checkpoint) {
          toast('Контрольная точка! Впереди — вращающийся барьер.'); audio.effect('checkpoint'); syncPhase();
        }
        if (oldRespawns !== state.respawns) {
          input.clear(true); accumulator = 0; audio.effect('respawn');
          toast('Осторожнее с барьером! Плот вернулся к точке.'); break;
        }
        if (state.eventId !== oldEvent && state.lastEvent === 'bump' && now > bumpCooldown) { audio.effect('bump'); bumpCooldown = now + 250; }
        if (state.lastEvent === 'finish') { input.clear(); accumulator = 0; audio.effect('finish'); syncPhase(); break; }
      }
    } else accumulator = 0;
    const actualThrust = state.phase === 'playing' && input.read().thrust && state.fire.burning;
    const velocity = Math.hypot(state.vx, state.vz);
    audio.update(actualThrust, state.fire.intensity);
    view.render(state, actualThrust, dt);
    timer.textContent = formatTime(state.elapsed); speed.innerHTML = `${velocity.toFixed(1)} <small>м/с</small>`;
    status.textContent = state.phase === 'ready' ? 'Готов к приключению' : state.phase === 'paused' ? 'Небольшая передышка' : state.phase === 'finished' ? 'Финиш!' : state.fire.phase === 'penalty' ? 'Перегрев — ждём пепел' : state.fire.phase === 'cooldown' ? 'Остываем после выдоха' : actualThrust ? 'Огненный дино-вперёд!' : velocity > 0.5 ? 'Плывём по инерции' : 'Выдохни немного огня';
    const heat = Math.round(state.fire.heat * 100);
    const mode = state.fire.phase === 'ready' ? actualThrust ? 'burning' : heat > 0 ? 'cooling' : 'ready' : state.fire.phase;
    element('fire-panel').dataset.mode = mode;
    element('fire-fill').style.transform = `scaleX(${state.fire.heat})`;
    element('fire-meter').setAttribute('aria-valuenow', String(heat));
    element('fire-value').textContent = `${heat}%`;
    element('fire-label').textContent = state.fire.phase === 'penalty' ? 'ПЕРЕГРЕВ' : state.fire.phase === 'cooldown' ? 'ОХЛАЖДЕНИЕ' : 'ЖАР ДИНО';
    element('fire-state').textContent = state.fire.phase === 'penalty' ? `Пепел через ${state.fire.penaltyRemaining.toFixed(1)} с` : state.fire.phase === 'cooldown' ? `Остынет через ${(state.fire.heat * COOLING_SECONDS).toFixed(1)} с` : state.fire.releaseRequired ? 'Отпусти и нажми огонь снова' : !actualThrust && heat > 0 ? 'Остываем · можно выдыхать снова' : `Запас огня · ${((1 - state.fire.heat) * FIRE_SECONDS).toFixed(1)} с`;
    element('thrust').classList.toggle('locked', state.fire.phase !== 'ready');
    element('thrust').setAttribute('aria-disabled', String(state.fire.phase !== 'ready'));
    const progress = Math.max(0, Math.min(100, (state.z - START_Z) / (FINISH_Z - START_Z) * 100));
    element('route-fill').style.width = `${progress}%`; element('route-dino').style.left = `${progress}%`;
    if (toastUntil && now > toastUntil) { element('toast').classList.remove('visible'); toastUntil = 0; }
    requestAnimationFrame(frame);
  }
  view.render(state, false, 1 / 60);
  await view.ready();
  view.render(state, false, 1 / 60);
  lastFrame = performance.now();
  element('loading').hidden = true; requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  element('loading').innerHTML = '<strong>Не удалось запустить 3D сцену</strong><span>Попробуй обновить страницу или открыть игру в браузере с поддержкой WebGL.</span>';
}
}
void boot();
