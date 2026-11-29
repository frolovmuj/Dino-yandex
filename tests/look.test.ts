import test from 'node:test';
import assert from 'node:assert/strict';
import { qualitySettings } from '../src/scene/look.ts';

test('quality URL accepts the three presets and falls back to high for unknown input', () => {
  assert.equal(qualitySettings('?quality=low').renderScaleCap, 1);
  assert.equal(qualitySettings('?quality=medium').renderScaleCap, 1.5);
  assert.equal(qualitySettings('?quality=high').renderScaleCap, 2);
  assert.deepEqual(qualitySettings('?quality=unknown'), qualitySettings(''));
  assert.deepEqual(qualitySettings('?quality=__proto__'), qualitySettings(''));
});

test('quality reduces rendering cost without reducing world/collision geometry', () => {
  const low = qualitySettings('?quality=low'), medium = qualitySettings('?quality=medium'), high = qualitySettings('?quality=high');
  assert.ok(low.shadowMapSize <= medium.shadowMapSize && medium.shadowMapSize <= high.shadowMapSize);
  assert.ok(low.samples <= medium.samples && medium.samples <= high.samples);
  assert.ok(low.detailDensity < high.detailDensity);
  assert.equal(low.bloom, false);
  assert.equal(high.bloom, true);
});
