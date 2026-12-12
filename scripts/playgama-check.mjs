import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4184', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
let browser;
const reports = [];
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview timeout')), 15000);
    server.stdout.on('data', data => { if (data.toString().includes('4184')) { clearTimeout(timer); resolve(); } });
    server.on('exit', code => { clearTimeout(timer); reject(new Error(`Preview exited: ${code}`)); });
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  await mkdir('output/playgama/qa', { recursive: true });
  for (const [name, language, device, width, height, hasTouch, finePointer = false] of [
    ['english-square-desktop', 'en', 'desktop', 800, 800, false],
    ['russian-small-phone', 'ru', 'mobile', 360, 640, true],
    ['english-landscape-tablet', 'en', 'tablet', 1024, 600, true],
    ['tablet-desktop-mode-portrait', 'en', 'desktop', 800, 1280, true],
    ['tablet-desktop-mode-landscape', 'ru', 'desktop', 1280, 800, true],
    ['tablet-with-mouse', 'en', 'desktop', 1024, 768, true, true],
    ['tablet-sdk-only', 'en', 'tablet', 1024, 600, false],
    ['narrow-desktop', 'en', 'desktop', 600, 800, false],
  ]) {
    const touchControls = device === 'mobile' || device === 'tablet' || hasTouch;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch, locale: language });
    if (finePointer) await context.addInitScript(() => {
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = query => {
        const result = matchMedia(query);
        if (query === '(any-pointer: coarse)') Object.defineProperty(result, 'matches', { value: false });
        return result;
      };
    });
    // Harness controls host events and device independently of CSS pointer/width heuristics.
    await context.route('**/playgama-bridge.js', async route => {
      await route.fulfill({ contentType: 'application/javascript', body: `(() => {
        const audio = window.Audio; window.__clips = [];
        window.Audio = function(...args) { const clip = new audio(...args); window.__clips.push(clip); return clip; };
        const handlers = new Map();
        window.__host = (name, value) => (handlers.get(name) || []).forEach(fn => fn(value));
        window.bridge = {
          isInitialized: false, initialize: async () => { bridge.isInitialized = true; },
          setGameLoadingProgress() {}, analytics: {send() {}}, device: {type:${JSON.stringify(device)}},
          EVENT_NAME: {AUDIO_STATE_CHANGED:'audio_state_changed',PAUSE_STATE_CHANGED:'pause_state_changed',INTERSTITIAL_STATE_CHANGED:'interstitial_state_changed'},
          platform: {id:'playgama',language:${JSON.stringify(language)},isAudioEnabled:true,isPaused:false,
            on(name, fn) { if(!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn); }, sendMessage:async()=>{}},
          storage: {get:async keys=>keys.map(key=>localStorage.getItem(key)),set:async(keys,values)=>keys.forEach((key,i)=>localStorage.setItem(key,values[i]))},
          advertisement: {isRewardedSupported:false,isInterstitialSupported:false,on() {}},
        };
      })();` });
    });
    const page = await context.newPage(), errors = [], externalAssets = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4184') && !request.url().startsWith('data:')) externalAssets.push(request.url()); });
    await page.goto('http://127.0.0.1:4184', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.body.dataset.phase === 'ready' && document.querySelector('#start:not(:disabled)'));
    assert.equal(await page.locator('html').getAttribute('lang'), language);
    assert.equal(await page.locator('#level-title').textContent(), language === 'en' ? 'Quiet Creek' : 'Тихая заводь');
    if (language === 'en') assert.equal(await page.evaluate(() => /[А-Яа-яЁё]/.test(document.body.innerText)), false, 'English menu has no untranslated Russian');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight), false);
    await page.locator('#shop-open').click();
    assert.equal(await page.locator('button[data-skin-id]').count(), 8);
    if (language === 'en') assert.equal(await page.evaluate(() => /[А-Яа-яЁё]/.test(document.querySelector('#shop-dialog').innerText)), false, 'English shop has no untranslated Russian');
    await page.locator('#shop-close').click();
    assert.equal(await page.locator('#touch-controls').isVisible(), false, `${name}: controls stay hidden in menu`);
    await page.screenshot({path:`output/playgama/qa/${name}-menu.png`});
    await page.locator('#start').click();
    await page.waitForFunction(() => document.body.dataset.phase === 'playing');
    assert.equal(await page.locator('#touch-controls').isVisible(), touchControls, `${name}: controls follow touch capability`);
    assert.match(await page.locator('#toast').textContent(), touchControls ? /Джойстик|Joystick/ : /Mouse/);
    const controls = touchControls ? ['pause','respawn','joystick','thrust'] : ['pause','respawn'];
    for (const id of controls) {
      const rect = await page.locator('#'+id).boundingBox();
      assert.ok(rect && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width + 1 && rect.y + rect.height <= height + 1, `${name}: ${id} stays inside the viewport`);
    }
    if (hasTouch) {
      const rect = await page.locator('#thrust').boundingBox();
      const stick = await page.locator('#joystick').boundingBox();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[
        {x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1},
        {x:stick.x+stick.width/2+25,y:stick.y+stick.height/2,id:2},
      ]});
      await page.waitForFunction(() => document.querySelector('#thrust').classList.contains('held'));
      assert.match(await page.locator('#joystick-knob').getAttribute('style'), /translate\(/, `${name}: joystick and fire work together`);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
      assert.equal(await page.locator('#thrust').evaluate(el=>el.classList.contains('held')),false);
      assert.equal(await page.locator('#joystick-knob').evaluate(el=>el.style.transform),'');
    }
    await page.screenshot({path:`output/playgama/qa/${name}-playing.png`});
    await page.evaluate(() => window.__host('audio_state_changed', false));
    assert.ok(await page.evaluate(() => window.__clips.every(clip => clip.muted && clip.paused)), 'platform mute silences every audio file: ' + JSON.stringify(await page.evaluate(() => window.__clips.map(({src,muted,paused})=>({src,muted,paused})))));
    await page.evaluate(() => window.__host('pause_state_changed', true));
    assert.equal(await page.locator('body').getAttribute('data-phase'),'paused');
    assert.equal(await page.locator('#touch-controls').isVisible(),false, `${name}: controls stay hidden on pause`);
    await page.waitForTimeout(100);
    const timer = await page.locator('#timer').textContent();
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#timer').textContent(),timer);
    await page.evaluate(() => window.__host('pause_state_changed', false));
    await page.locator('#resume').click();
    assert.equal(await page.locator('#touch-controls').isVisible(),touchControls);
    assert.ok(await page.evaluate(() => window.__clips.every(clip=>clip.muted && clip.paused)), 'platform mute persists after resume');
    await page.evaluate(() => window.__host('audio_state_changed', true));
    await page.locator('#pause').click();
    await page.locator('#back-to-menu').click();
    assert.deepEqual(errors,[]); assert.deepEqual(externalAssets,[]);
    reports.push({name, language, device, hasTouch, finePointer, viewport:{width,height}, errors, externalAssets, passed:true});
    await context.close();
  }
  await writeFile('output/playgama/qa/report.json', JSON.stringify(reports,null,2));
  console.log(JSON.stringify(reports));
} finally { await browser?.close(); server.kill('SIGTERM'); }
