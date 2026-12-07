import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
const output = 'artifacts/respawn';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const checked = [], errors = [];
try {
  for (const [level, kind, words] of [
    ['desert', 'crab', /краб/i],
    ['winter', 'crab', /краб/i],
    ['desert', 'gate', /крутил|вращающ/i],
    ['winter', 'hanging-log', /бревн/i],
  ]) {
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
    await page.locator(`[data-level-id="${level}"]`).click();
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 });
    await page.locator('#start').click();
    const before = await page.evaluate(() => window.__dinoDebug.session.state.respawns);
    await page.evaluate(async expected => {
      const { createGame, stepGame, FIXED_STEP } = await import('/src/game/simulation.ts');
      const session = window.__dinoDebug.session, course = session.level.course;
      for (let time = 0; time <= 30; time += 0.5) {
        const points = expected === 'crab'
          ? course.shuttles.map(crab => ({ x: crab.xAt(time), z: crab.z }))
          : (expected === 'gate' ? course.gates : course.pendulums).map(hazard => {
            const segment = hazard.segmentAt(time);
            return { x: (segment.ax + segment.bx) / 2, z: (segment.az + segment.bz) / 2 };
          });
        for (const point of points) {
          const probe = createGame(course);
          Object.assign(probe, { phase: 'playing', elapsed: time, ...point });
          stepGame(probe, { aimX: 0, aimZ: 1, thrust: false }, FIXED_STEP, course);
          if (probe.lastRespawnCause !== expected || probe.respawns !== 1) continue;
          Object.assign(session.state, { elapsed: time, ...point, vx: 0, vz: 0 });
          return;
        }
      }
      throw new Error(`No isolated authored collision found for ${expected}`);
    }, kind);
    await page.waitForFunction(previous => window.__dinoDebug.session.state.respawns > previous, before, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__dinoDebug.session.state.lastRespawnCause), kind);
    const message = await page.locator('#toast').textContent();
    assert.match(message, words);
    if (kind === 'crab') assert.doesNotMatch(message, /крутил/i);
    checked.push({ level, kind, message });
    await page.screenshot({ path: `${output}/${level}-${kind}.png` });
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/report.json`, JSON.stringify({ checked, errors }, null, 2));
  console.log(JSON.stringify({ checked, errors }, null, 2));
} finally { await browser.close(); }
