import { t, setLanguage, localizeDocument } from './i18n.ts';
import bridge from '@playgama/bridge';
import { createProfileStore } from './platform/profile-store.ts';

function localStorageOrNull(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

function showBootstrapError(error: unknown) {
  const loading = document.getElementById('loading');
  if (!loading) return;
  document.body.style.visibility = 'visible';
  loading.hidden = false;
  loading.style.cssText = 'position:fixed;z-index:30;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:#183D3D;color:#F6EFE2;text-align:center;font:700 16px Arial,sans-serif';
  loading.innerHTML = t('<strong>Не удалось запустить Playgama Bridge</strong><span>Проверь соединение и попробуй ещё раз.</span><button id="bridge-retry" type="button">Повторить</button>');
  const retry = document.getElementById('bridge-retry') as HTMLButtonElement | null;
  if (retry) retry.style.cssText = 'padding:12px 22px;border:2px solid #F6EFE2;border-radius:99px;background:#2A9D8F;color:white;font-weight:900';
  retry?.addEventListener('click', () => { void bootstrap(); }, { once: true });
  console.error(error);
}

async function bootstrap() {
  let bridgeReady = false;
  try {
    bridge.gameVersion = '0.2.0';
    await bridge.initialize();
    bridgeReady = bridge.isInitialized;
  } catch (error) {
    if (!import.meta.env.DEV) { showBootstrapError(error); return; }
    // A local dev server without an initialized SDK may still run on browser storage.
  }

  if (!bridgeReady && !import.meta.env.DEV) {
    showBootstrapError(new Error('Playgama Bridge did not initialize.'));
    return;
  }
  if (bridgeReady) bridge.setGameLoadingProgress(5);

  setLanguage(bridgeReady ? bridge.platform.language : 'en');
  localizeDocument();
  document.body.style.visibility = 'visible';
  document.body.dataset.device = bridgeReady ? bridge.device.type : 'desktop';
  const local = import.meta.env.DEV ? localStorageOrNull() : null;
  const offlineMock = import.meta.env.DEV && bridgeReady && (bridge.platform.id === 'mock' || bridge.platform.id === 'standalone');
  const store = createProfileStore(bridgeReady && !offlineMock ? bridge.storage : null, local);
  const loaded = await store.load();
  // A private .env.local grant runs once per browser, only on local dev storage.
  if (import.meta.env.DEV && loaded.mode === 'offline' && local &&
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
    const coins = Number(import.meta.env.VITE_LOCAL_PROFILE_COINS);
    const grantKey = `dino-drift.local-coins.${coins}`;
    try {
      if (Number.isSafeInteger(coins) && coins > 0 && !local.getItem(grantKey)) {
        const granted = { ...loaded.profile, coins };
        if (await store.persist(granted)) {
          loaded.profile = granted;
          local.setItem(grantKey, 'claimed');
        }
      }
    } catch { /* Keep the existing profile when local storage is unavailable. */ }
  }
  if (bridgeReady) bridge.setGameLoadingProgress(20);

  try {
    const { boot } = await import('./main.ts');
    await boot({ profile: loaded.profile, profileStore: store, profileMessage: loaded.message,
      bridgeReady, offlineMock });
    if (bridgeReady) {
      bridge.setGameLoadingProgress(100);
      void bridge.platform.sendMessage('game_ready').catch(error => console.warn('Bridge game_ready failed', error));
    }
  } catch (error) {
    showBootstrapError(error);
  }
}

void bootstrap();
