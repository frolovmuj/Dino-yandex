import { t } from './i18n.ts';
import { createTelemetry } from './platform/telemetry.ts';
import './design-tokens.css';
import './style.css';
import bridge from '@playgama/bridge';
import { pauseGame, resumeGame, returnToCheckpoint, stepGame, FIXED_STEP } from './game/simulation';
import { formatRespawnMessage } from './ui/respawn-message.ts';
import { createRenderState } from './game/render-state';
import { DESERT_LEVEL } from './levels';
import type { LevelId } from './levels/types';
import { createView } from './scene/view';
import { createInput } from './input';
import { configureControlMode, usesTouchControls } from './ui/control-mode.ts';
import { createAudio } from './audio';
import { createSession } from './game/session';
import type { CampaignProgress } from './game/campaign';
import { createProfileStore } from './platform/profile-store';
import { createRewardedAdController } from './platform/rewarded-ad';
import { mountLevelPicker, renderLevelHud } from './ui/levels';
import { createHud, formatTime } from './ui/hud';
import { mountShopPreview } from './ui/shop-preview.ts';
import { skinDefinition } from './game/skins.ts';
import { ECONOMY, SKIN_IDS } from './game/economy';

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type BootOptions = { profile: CampaignProgress; profileMessage: string | null; profileStore: ReturnType<typeof createProfileStore>; bridgeReady: boolean; offlineMock: boolean };

export async function boot({ profile, profileStore, profileMessage, bridgeReady, offlineMock }: BootOptions) {
  try {
    configureControlMode(document.body.dataset.device);
    const canvas = element<HTMLCanvasElement>('game');
    const progress = profile;
    const view = createView(canvas, DESERT_LEVEL), input = createInput(canvas, view.aimAt), audio = createAudio();
    const hud = createHud(), renderState = createRenderState();
    const telemetry = createTelemetry(bridgeReady ? (name, data) => bridge.analytics.send(name, data) : () => {});
    let accumulator = 0, lastFrame = performance.now(), toastUntil = 0, bumpCooldown = 0;
    let bootReady = false, onboardingShown = false, frozenFrameDrawn = false;
    const toast = (message: string) => {
      element('toast').textContent = t(message);
      element('toast').classList.add('visible');
      toastUntil = performance.now() + 3000;
    };
    const resetTransientState = () => {
      renderState.reset();
      input.clear(true); audio.suspend(); accumulator = 0; lastFrame = performance.now(); toastUntil = 0; bumpCooldown = 0;
      element('toast').classList.remove('visible'); view.resetRun();
    };
    const session = createSession(DESERT_LEVEL, progress, {
      loadLevel: level => view.loadLevel(level),
      resetTransientState,
      persist: (next: CampaignProgress) => profileStore.persist(next),
      reportError: message => {
        const dialog = document.getElementById('shop-dialog') as HTMLDialogElement | null;
        if (dialog?.open) element('shop-status').textContent = t(message);
        else toast(message);
      },
    });
    const shop = element<HTMLDialogElement>('shop-dialog');
    const shopPreview = mountShopPreview(shop, element<HTMLCanvasElement>('shop-preview-canvas'), element('shop-preview-name'));
    let adPending = false, returnToShopAfterAd = false, adState = 'closed';
    let hostPaused = bridgeReady ? bridge.platform.isPaused : false;
    let userMuted = false, platformAudioEnabled = bridgeReady ? bridge.platform.isAudioEnabled : true;
    const rewarded = bridgeReady ? createRewardedAdController(bridge.advertisement,
      () => session.grantRewardedCoins(Date.now()),
      () => Date.now() < session.progress.adRewardAvailableAt,
      state => {
        adState = state;
        adPending = state === 'loading' || state === 'opened';
        updateAdControls();
        if (state === 'rewarded') element('shop-status').textContent = session.lastSaveSucceeded
          ? t('Награда за рекламу: +250 диномонет!')
          : t('Начислено +250 диномонет, но профиль не удалось сохранить. Награда действует в этой сессии.');
        else if (state === 'closed') element('shop-status').textContent = t('Реклама закрыта. Награда не начислена.');
        else if (state === 'failed') element('shop-status').textContent = t('Не удалось показать рекламу. Попробуй позже.');
        if (!adPending && returnToShopAfterAd && session.state.phase === 'ready') {
          returnToShopAfterAd = false;
          renderShop(); shop.showModal(); element<HTMLButtonElement>('shop-close').focus();
        }
        if (!adPending) renderShop();
      }) : null;
    const adSupported = rewarded?.supported ?? false;

    function renderShop() {
      const activeSkinId = (document.activeElement as HTMLElement | null)?.dataset.skinId;
      element('shop-balance').textContent = String(session.progress.coins);
      element('coin-balance').textContent = String(session.progress.coins);
      const purchasedItems = SKIN_IDS.map((id, index) => {
        const owned = session.progress.ownedSkins.includes(id), selected = session.progress.selectedSkinId === id;
        const price = ECONOMY.skins[index];
        const skin = skinDefinition(id);
        const label = !owned ? t(`КУПИТЬ · ${price} ◈`) : selected ? t('ВЫБРАН') : t('ВЫБРАТЬ');
        const disabled = selected || (!owned && session.progress.coins < price) || adPending;
        return `<article class="shop-item"><div><h3><button class="shop-skin-name" type="button" data-preview-skin-id="${id}" aria-pressed="${shopPreview.selected === id}">${t(skin.name)}</button></h3><p>${t(skin.description)}</p></div><button type="button" data-skin-id="${id}" ${disabled ? 'disabled' : ''}>${label}</button></article>`;
      });
      const defaultSelected = session.progress.selectedSkinId === 'default';
      purchasedItems.push(t(`<article class="shop-item"><div><h3><button class="shop-skin-name" type="button" data-preview-skin-id="default" aria-pressed="${shopPreview.selected === 'default'}">Стандартный скин</button></h3><p>Бесплатно · оригинальный облик.</p></div><button type="button" data-skin-id="default" ${defaultSelected || adPending ? 'disabled' : ''}>${defaultSelected ? 'ВЫБРАН' : 'ВЫБРАТЬ'}</button></article>`));
      element('shop-items').innerHTML = purchasedItems.join('');
      updateAdControls();
      if (profileMessage && !element('shop-status').textContent) element('shop-status').textContent = t(profileMessage);
      if (activeSkinId) {
        const buttons = [...element<HTMLDivElement>('shop-items').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
        const current = buttons.find(button => button.dataset.skinId === activeSkinId);
        const ids = [...SKIN_IDS, 'default'];
        const previousIndex = ids.indexOf(activeSkinId as typeof ids[number]);
        (current ?? buttons.find(button => ids.indexOf(button.dataset.skinId as typeof ids[number]) > previousIndex) ?? buttons[0] ?? element<HTMLButtonElement>('shop-close')).focus();
      }
    }
    function updateAdControls() {
      const button = element<HTMLButtonElement>('shop-ad');
      const unavailable = element('shop-ad-unavailable');
      button.hidden = !adSupported;
      unavailable.hidden = adSupported;
      unavailable.textContent = offlineMock ? t('Реклама доступна при запуске на Playgama.') : t('На этой платформе реклама недоступна.');
      button.disabled = adPending || !adSupported || Date.now() < session.progress.adRewardAvailableAt;
      const remaining = Math.max(0, session.progress.adRewardAvailableAt - Date.now());
      element('shop-ad-countdown').textContent = adPending
        ? adState === 'opened' ? t('Смотрим рекламу…') : t('Загружаем рекламу…')
        : remaining > 0 ? t(`Повторно через ${Math.floor(remaining / 60_000).toString().padStart(2, '0')}:${Math.floor(remaining / 1000 % 60).toString().padStart(2, '0')}`)
          : adSupported ? t('Награда доступна · раз в 5 минут') : '';
      picker.update(session.progress, session.level.id, session.loading || adPending || hostPaused);
      element<HTMLButtonElement>('start').disabled = adPending || hostPaused || session.loading;
    }
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__dinoDebug = {
        get session() { return session; },
        get view() { return view; },
        flushProfile: () => profileStore.flush(),
      };
    }
    // Test-only browser checks inject this binding into a routed Vite response.
    const picker = mountLevelPicker(element('level-picker'), id => { void selectLevel(id); });
    const loading = element('loading');
    const loadingTitle = loading.querySelector('strong')!;
    const defaultLoadingTitle = loadingTitle.textContent ?? t('Собираем плот…');

    function syncPhase() {
      frozenFrameDrawn = false;
      view.setSkin(session.progress.selectedSkinId);
      const state = session.state, level = session.level;
      document.body.dataset.phase = state.phase;
      element('intro').hidden = state.phase !== 'ready';
      element('pause-overlay').hidden = state.phase !== 'paused';
      element('finish-overlay').hidden = state.phase !== 'finished';
      element<HTMLButtonElement>('pause').disabled = state.phase !== 'playing' && state.phase !== 'paused';
      element<HTMLButtonElement>('respawn').disabled = state.phase !== 'playing';
      element<HTMLButtonElement>('start').disabled = session.loading || adPending || hostPaused;
      for (const id of ['next-level', 'restart-finished', 'finish-menu']) element<HTMLButtonElement>(id).disabled = session.loading || adPending || hostPaused;
      element<HTMLButtonElement>('resume').disabled = adPending || hostPaused;
      loadingTitle.textContent = session.loading ? t('Готовим новый маршрут…') : defaultLoadingTitle;
      loading.hidden = bootReady && !session.loading;
      element('checkpoint-label').classList.toggle('reached', state.checkpoint);
      renderLevelHud(level, state.checkpoint ? state.respawnZ : level.course.definition.startZ);
      picker.update(session.progress, level.id, session.loading || adPending || hostPaused);
      element('coin-balance').textContent = String(session.progress.coins);
      const next = level.id !== 'winter';
      element<HTMLButtonElement>('next-level').hidden = state.phase !== 'finished' || !next;
      element('campaign-complete').hidden = state.phase !== 'finished' || next;
      if (state.phase === 'finished') {
        element('finish-time').textContent = formatTime(state.elapsed);
        element('finish-respawns').textContent = state.respawns ? t(`Возвращений к точке: ${state.respawns}`) : t('Чистый заплыв — без возвращений!');
      }
      updateAdControls();
    }
    function start() {
      if (shop.open || adPending || hostPaused) return;
      if (usesTouchControls() && document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => {});
      session.start();
      if (session.state.phase === 'playing') {
        audio.unlock();
        telemetry.progress('progression_started', session.level.id);
        if (!onboardingShown) {
          onboardingShown = true;
          toast(usesTouchControls() ? t('Джойстик — направление. Удерживай ОГОНЬ. Доберись до флагов!') : t('Мышь — направление. Удерживай ПРОБЕЛ. Доберись до флагов!'));
          toastUntil = performance.now() + 8000;
        }
      }
      syncPhase();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    function pause() {
      const state = session.state;
      renderState.reset(); input.clear(); pauseGame(state); accumulator = 0; audio.suspend(); syncPhase();
    }
    function resume() {
      if (adPending || hostPaused) return;
      renderState.reset(); audio.unlock(); input.clear(); resumeGame(session.state); accumulator = 0; lastFrame = performance.now(); syncPhase();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    function showInterstitial() {
      if (bridgeReady && bridge.advertisement.isInterstitialSupported && !adPending) {
        input.clear(true); audio.suspend(); bridge.advertisement.showInterstitial('run_break');
      }
    }
    function returnToMenu() {
      if (session.state.phase === 'playing' || session.state.phase === 'paused') telemetry.progress('progression_failed', session.level.id, 'abandoned');
      session.returnToMenu(); audio.suspend(); syncPhase(); showInterstitial();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    async function transition(task: Promise<boolean>) {
      if (adPending || hostPaused) return;
      syncPhase();
      const selected = await task;
      if (selected) { input.clear(true); view.resetRun(); }
      syncPhase();
    }
    function selectLevel(id: LevelId) { if (!adPending) void transition(session.selectLevel(id)); }
    function nextLevel() { if (!adPending) void transition(session.nextLevel()); }

    function requestShopAd() {
      if (!rewarded || !adSupported || adPending || hostPaused || !shop.open || session.state.phase !== 'ready') return;
      if (Date.now() < session.progress.adRewardAvailableAt) { updateAdControls(); return; }
      returnToShopAfterAd = shop.open;
      if (shop.open) shop.close();
      input.clear(true); audio.suspend();
      adPending = true; adState = 'loading'; updateAdControls();
      const result = rewarded.request(ECONOMY.rewarded.placement);
      if (result !== 'started') {
        adPending = false;
        element('shop-status').textContent = result === 'cooldown' ? t('Награду можно получить раз в 5 минут.') : t('Не удалось запустить рекламу. Попробуй позже.');
        if (returnToShopAfterAd) { returnToShopAfterAd = false; renderShop(); shop.showModal(); element<HTMLButtonElement>('shop-close').focus(); }
        updateAdControls();
      }
    }

    for (const id of ['start', 'restart-finished']) element(id).addEventListener('click', start);
    element('resume').addEventListener('click', resume);
    element('back-to-menu').addEventListener('click', returnToMenu);
    element('finish-menu').addEventListener('click', returnToMenu);
    element('next-level').addEventListener('click', nextLevel);
    element('pause').addEventListener('click', () => session.state.phase === 'paused' ? resume() : pause());
    element('shop-open').addEventListener('click', () => {
      if (session.state.phase !== 'ready' || session.loading || adPending || hostPaused) return;
      input.clear(true); renderShop(); shop.showModal(); element<HTMLButtonElement>('shop-close').focus();
    });
    element('shop-close').addEventListener('click', () => shop.close());
    shop.addEventListener('close', () => { input.clear(true); syncPhase(); });
    element('shop-items').addEventListener('click', event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-skin-id]');
      if (!button) return;
      const id = button.dataset.skinId ?? '';
      if (id === 'default' || session.progress.ownedSkins.includes(id as typeof SKIN_IDS[number])) {
        const choice = session.selectSkin(id);
        if (choice === 'selected') element('shop-status').textContent = id === 'default' ? t('Выбран стандартный скин.') : t(`Выбран ${button.closest('.shop-item')?.querySelector('h3')?.textContent ?? 'скин'}.`);
      } else {
        const result = session.purchaseSkin(id);
        if (result === 'purchased') element('shop-status').textContent = t(`${button.closest('.shop-item')?.querySelector('h3')?.textContent ?? 'Скин'} куплен и выбран!`);
        else if (result === 'purchased-unsaved') element('shop-status').textContent = t('Покупка действует в этой сессии, но не удалось сохранить профиль.');
        else if (result === 'insufficient') element('shop-status').textContent = t('Не хватает диномонет. Пройди трассу, чтобы заработать ещё.');
        else if (result === 'owned') element('shop-status').textContent = t('Этот скин уже куплен.');
        else if (result === 'unknown') element('shop-status').textContent = t('Не удалось найти этот товар.');
      }
      view.setSkin(session.progress.selectedSkinId);
      frozenFrameDrawn = false;
      renderShop();
    });
    document.addEventListener('click', event => {
      if ((event.target as Element).closest('button') && !adPending && !hostPaused && !document.hidden && (session.state.phase === 'ready' || session.state.phase === 'playing')) { audio.unlock(); audio.effect('click'); }
    });
    element('shop-ad').addEventListener('click', requestShopAd);
    for (const action of document.querySelectorAll<HTMLButtonElement>('.placeholder-action')) {
      action.addEventListener('click', () => toast(action.dataset.message ?? t('Эта возможность скоро появится.')));
    }
    element('music').addEventListener('click', () => { if (hostPaused || adPending || document.hidden) return; audio.unlock(); element('music').setAttribute('aria-pressed', String(audio.toggleMusic())); });
    element('exit').addEventListener('click', () => toast(t('Чтобы выйти, закрой эту вкладку.')));
    element('solo-mode').addEventListener('click', () => toast(t('Выбран одиночный заплыв.')));
    element('respawn').addEventListener('click', () => {
      const state = session.state, level = session.level;
      if (state.phase !== 'playing' || session.loading) return;
      renderState.reset(); input.clear(true); returnToCheckpoint(state, level.course); accumulator = 0; audio.effect('respawn');
      toast(state.checkpoint ? t('Снова у контрольной точки. Попробуем ещё!') : t('Плот вернулся к старту.'));
    });
    element('mute').addEventListener('click', () => {
      userMuted = !userMuted;
      applyAudioPermission();
    });
    window.addEventListener('keydown', e => {
      if (shop.open) return;
      const phase = session.state.phase;
      if (e.code === 'KeyP' && !e.repeat) { if (phase === 'playing') pause(); else if (phase === 'paused') resume(); }
    });
    window.addEventListener('blur', () => { audio.suspend(); if (session.state.phase === 'playing') pause(); });
    window.addEventListener('pointercancel', () => { if (session.state.phase === 'playing') pause(); else input.clear(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); if (session.state.phase === 'playing') pause(); } applyAudioPermission(); });
    window.addEventListener('resize', () => { view.resize(); frozenFrameDrawn = false; });
    view.scene.getEngine().onContextRestoredObservable.add(() => { frozenFrameDrawn = false; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (session.state.phase === 'playing') pause(); toast(t('Графика приостановлена. Обнови страницу, если изображение не вернётся.')); });
    function applyAudioPermission() {
      const muted = userMuted || !platformAudioEnabled || document.hidden, button = element('mute');
      audio.setMuted(muted);
      button.dataset.muted = String(muted);
      button.setAttribute('aria-label', muted ? t('Включить звук') : t('Выключить звук'));
      button.title = muted ? t('Включить звук') : t('Выключить звук');
      button.setAttribute('aria-pressed', String(muted));
    }
    if (bridgeReady) {
      bridge.advertisement.on(bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, state => {
        adPending = state === 'loading' || state === 'opened';
        if (adPending) { input.clear(true); audio.suspend(); }
        syncPhase();
      });
      bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, paused => {
        hostPaused = Boolean(paused);
        if (hostPaused) { audio.suspend(); if (session.state.phase === 'playing') pause(); }
        else syncPhase();
      });
      bridge.platform.on(bridge.EVENT_NAME.AUDIO_STATE_CHANGED, enabled => {
        platformAudioEnabled = Boolean(enabled); applyAudioPermission();
      });
    }
    applyAudioPermission();
    window.setInterval(() => { if (shop.open && adSupported) updateAdControls(); }, 1000);
    syncPhase();

    function frame(now: number) {
      const state = session.state, level = session.level;
      const dt = Math.min(0.075, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
      const controls = input.read(dt);
      telemetry.frame(now, !document.hidden && !session.loading && !adPending && !hostPaused && state.phase === 'playing');
      if (!session.loading && !adPending && !hostPaused && state.phase === 'playing') {
        accumulator += dt;
        while (accumulator >= FIXED_STEP) {
          const oldRespawns = state.respawns, oldEvent = state.eventId;
          const oldFirePhase = state.fire.phase, oldAsh = state.fire.ashId;
          renderState.capture(state);
          stepGame(state, controls, FIXED_STEP, level.course); accumulator -= FIXED_STEP;
          const checkpointCoins = session.collectCheckpointRewards();
          if (checkpointCoins > 0 && session.lastSaveSucceeded) toast(t(`+${checkpointCoins} диномонет за контрольную точку!`));
          if (checkpointCoins > 0) element('coin-balance').textContent = String(session.progress.coins);
          if (oldFirePhase !== 'penalty' && state.fire.phase === 'penalty') { toast(t('Перегрев! Секунда передышки — сейчас будет пепел.')); audio.effect('overheat'); }
          if (state.fire.ashId !== oldAsh) { toast(t('Апчхи! Штраф окончен — огонь восстанавливается.')); audio.effect('ash'); }
          if (state.eventId !== oldEvent && state.lastEvent === 'checkpoint') {
            if (checkpointCoins === 0) toast(t('Флаг пройден! При падении плот вернётся сюда.')); audio.effect('checkpoint'); syncPhase();
          }
          if (state.eventId !== oldEvent && state.lastEvent === 'rock-hit') {
            toast(t('Острые камни взрывают дино!')); audio.effect('bump');
          }
          if (oldRespawns !== state.respawns) {
            telemetry.progress('progression_failed', level.id, state.lastRespawnCause ?? 'fall');
            input.clear(true); accumulator = 0; audio.effect('respawn');
            toast(formatRespawnMessage(state.lastRespawnCause, state.checkpoint)); break;
          }
          if (state.eventId !== oldEvent && state.lastEvent === 'bump' && now > bumpCooldown) { audio.effect('bump'); bumpCooldown = now + 250; }
          if (state.lastEvent === 'finish') {
            const rewards = session.completeRun();
            telemetry.progress('progression_completed', level.id);
            if (rewards) {
              const rows = [
                t(`Контрольные точки: +${rewards.checkpoint}`),
                t(`Финиш: +${rewards.finish}`),
                ...(rewards.firstFinish ? [t(`Первое прохождение: +${rewards.firstFinish}`)] : []),
                ...(rewards.cleanFinish ? [t(`Без возвращений: +${rewards.cleanFinish}`)] : []),
                t(`<strong>Итого за заезд: +${rewards.checkpoint + rewards.finish + rewards.firstFinish + rewards.cleanFinish}</strong>`),
                ...(!session.lastSaveSucceeded ? [t('Награды действуют в этой сессии, но не удалось сохранить их в этом браузере.')] : []),
              ];
              element('finish-rewards').innerHTML = rows.map(row => `<span>${row}</span>`).join('');
            }
            input.clear(); accumulator = 0; audio.effect('finish'); syncPhase(); showInterstitial(); break;
          }
        }
      } else accumulator = 0;
      const actualThrust = !session.loading && state.phase === 'playing' && controls.thrust && state.fire.burning;
      audio.update(actualThrust, state.fire.intensity);
      const freezeWorld = state.phase === 'paused' || shop.open;
      if (!document.hidden && !session.loading && !adPending && !hostPaused && (!freezeWorld || !frozenFrameDrawn)) {
        view.render(renderState.sample(state, accumulator), actualThrust, dt);
        frozenFrameDrawn = freezeWorld;
      }
      hud.update(state, level.course, now);
      if (toastUntil && now > toastUntil) { element('toast').classList.remove('visible'); toastUntil = 0; }
      requestAnimationFrame(frame);
    }
    view.render(session.state, false, 1 / 60);
    await view.ready();
    view.render(session.state, false, 1 / 60);
    lastFrame = performance.now();
    bootReady = true; syncPhase(); requestAnimationFrame(frame);
    loading.hidden = true;
  } catch (error) {
    console.error(error);
    element('loading').innerHTML = t('<strong>Не удалось запустить 3D сцену</strong><span>Попробуй обновить страницу или открыть игру в браузере с поддержкой WebGL.</span>');
    element('loading').hidden = false;
    throw error;
  }
}
