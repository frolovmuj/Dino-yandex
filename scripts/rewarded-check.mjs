import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const output = 'artifacts/rewarded';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const checked = [], errors = [];
// A controlled Bridge transport exercises real application code without displaying paid ads.
const sdk = `(() => {
 const ads = new Map(), platform = new Map();
 const on = map => (name, fn) => { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn); };
 const off = map => (name, fn) => map.get(name)?.delete(fn);
 const emit = (map, name, value) => { for (const fn of [...(map.get(name)||[])]) fn(value); };
 const adEvent = 'rewarded_state_changed';
 window.__qaBridge = { requests: 0, mode: 'manual', failWrites: false,
   emit(state) { bridge.advertisement.rewardedState=state; emit(ads,adEvent,state); },
   pause(value) { emit(platform,'pause_state_changed',value); },
   audio(value) { bridge.platform.isAudioEnabled=value; emit(platform,'audio_state_changed',value); }
 };
 window.bridge = {
   isInitialized: false, initialize: async () => {window.bridge.isInitialized=true;}, setGameLoadingProgress: () => {},
   EVENT_NAME: {REWARDED_STATE_CHANGED:adEvent,PAUSE_STATE_CHANGED:'pause_state_changed',AUDIO_STATE_CHANGED:'audio_state_changed'},
   device: {type:'desktop'},
   analytics: {send() {}},
   platform: {id:'playgama',language:'ru',isAudioEnabled:true,isPaused:false,on:on(platform),off:off(platform),sendMessage:async()=>{}},
   storage: {
     get: async keys => keys.map(key => localStorage.getItem(key)),
     set: async (keys,values) => { if(window.__qaBridge.failWrites) throw new Error('QA storage failed'); keys.forEach((key,i)=>localStorage.setItem(key,values[i])); }
   },
   advertisement: {isRewardedSupported:true,rewardedState:'closed',rewardedPlacement:'shop_coins',on:on(ads),off:off(ads),
     showRewarded() { window.__qaBridge.requests++; if(window.__qaBridge.mode==='throw') throw new Error('QA ad request failed'); window.__qaBridge.emit('loading'); }
   }
 };
})();`;
const ready = async page => {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
};
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.route('**/playgama-bridge.js', route => route.fulfill({ contentType: 'application/javascript', body: sdk }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  await page.locator('#shop-open').click();
  assert.equal(await page.locator('button[data-skin-id]').count(), 8);
  assert.equal(await page.locator('button[data-skin-id="default"]').isDisabled(), true);
  const ad = page.locator('#shop-ad');
  assert.equal(await ad.isVisible(), true);
  await ad.click();
  assert.equal(await page.evaluate(() => window.__qaBridge.requests), 1);
  await page.evaluate(() => {
    document.querySelector('#start').click();
    document.querySelector('#shop-open').click();
    window.__qaBridge.emit('opened');
  });
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'ready');
  assert.equal(await page.locator('#shop-dialog').evaluate(dialog => dialog.open), false, 'shop must not cover the ad overlay');
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 0);
  await page.evaluate(() => window.__qaBridge.emit('closed'));
  await page.waitForFunction(() => document.querySelector('#shop-dialog').open);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 0);
  assert.equal(await ad.isEnabled(), true);
  checked.push('Cancelled video gives no reward or cooldown, pending video blocks game start');

  await ad.click();
  await page.evaluate(() => window.__qaBridge.emit('failed'));
  await page.waitForFunction(() => document.querySelector('#shop-dialog').open);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 0);
  assert.equal(await ad.isEnabled(), true);
  await page.evaluate(() => { window.__qaBridge.mode='throw'; });
  await ad.click();
  await page.waitForFunction(() => document.querySelector('#shop-dialog').open);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 0);
  await page.evaluate(() => { window.__qaBridge.mode='manual'; });
  checked.push('Failed video and thrown request allow retry without reward or cooldown');

  await ad.click();
  const before = Date.now();
  await page.evaluate(() => { window.__qaBridge.emit('opened'); window.__qaBridge.emit('rewarded'); window.__qaBridge.emit('rewarded'); });
  await page.waitForFunction(() => document.querySelector('#shop-dialog').open);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 250);
  const availableAt = await page.evaluate(() => window.__dinoDebug.session.progress.adRewardAvailableAt);
  assert.ok(availableAt >= before + 299000 && availableAt <= Date.now() + 300000);
  assert.equal(await ad.isDisabled(), true);
  await page.screenshot({ path: `${output}/desktop-cooldown.png` });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('dino-drift.profile.v4') || '{}').coins === 250);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
  await page.locator('#shop-open').click();
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.coins), 250);
  assert.equal(await ad.isDisabled(), true);
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.progress.adRewardAvailableAt), availableAt);
  checked.push('Rewarded grants exactly 250 once, five-minute cooldown survives reload');
  await page.clock.setFixedTime(availableAt + 1);
  await page.waitForFunction(() => !document.querySelector('#shop-ad').disabled);
  assert.equal(await ad.isEnabled(), true);
  checked.push('Ad button becomes available after five minutes');
  await page.locator('#shop-close').click();
  await page.evaluate(() => window.__qaBridge.pause(true));
  await page.evaluate(() => document.querySelector('#start').click());
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'ready');
  assert.equal(await page.locator('#start').isDisabled(), true);
  await page.evaluate(() => window.__qaBridge.pause(false));
  await page.locator('#start').click();
  await page.evaluate(() => window.__qaBridge.pause(true));
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'paused');
  await page.evaluate(() => document.querySelector('#resume').click());
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'paused');
  await page.evaluate(() => window.__qaBridge.pause(false));
  assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.phase), 'paused');
  await page.locator('#resume').click();
  await page.evaluate(() => window.__qaBridge.audio(false));
  assert.equal(await page.locator('#mute').getAttribute('data-muted'), 'true');
  await page.evaluate(() => window.__qaBridge.audio(true));
  await page.locator('#mute').click();
  await page.evaluate(() => { window.__qaBridge.audio(false); window.__qaBridge.audio(true); });
  assert.equal(await page.locator('#mute').getAttribute('data-muted'), 'true', 'host audio events preserve user mute');
  checked.push('Host pause blocks start and resume, audio permission preserves user mute');
  await context.close();

  const unsupported = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await unsupported.route('**/playgama-bridge.js', route => route.fulfill({ contentType: 'application/javascript', body: sdk + '\nbridge.advertisement.isRewardedSupported=false; bridge.platform.isAudioEnabled=false;' }));
  const mobile = await unsupported.newPage();
  mobile.on('pageerror', error => errors.push(error.message));
  await ready(mobile);
  assert.equal(await mobile.locator('#mute').getAttribute('data-muted'), 'true');
  await mobile.locator('#shop-open').tap();
  assert.equal(await mobile.locator('#shop-ad').isVisible(), false);
  await mobile.screenshot({ path: `${output}/mobile-unsupported.png` });
  checked.push('Unsupported platform hides ad action and leaves the shop available');
  await unsupported.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/report.json`, JSON.stringify({ checked, errors }, null, 2));
  console.log(JSON.stringify({ checked, errors }, null, 2));
} finally { await browser.close(); }
