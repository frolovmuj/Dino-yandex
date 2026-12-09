import test from 'node:test';
import assert from 'node:assert/strict';
import { joystickDeadZone, smoothJoystickAngle } from '../src/ui/joystick.ts';

test('mobile stick ignores a larger centre zone on every layout', () => {
  for (const width of [86, 104, 114]) {
    assert.ok(joystickDeadZone(width) >= 12);
    assert.ok(joystickDeadZone(width) < width * 0.3);
  }
});

test('sudden stick movements turn gradually without overshooting', () => {
  const first = smoothJoystickAngle(0, Math.PI / 2, 1 / 60);
  assert.ok(first > 0 && first <= 5 / 60);
  let angle = first;
  for (let i = 0; i < 60; i++) angle = smoothJoystickAngle(angle, Math.PI / 2, 1 / 60);
  assert.ok(angle <= Math.PI / 2 && angle > Math.PI / 2 - 0.01);
});

test('smoothing follows the shortest arc across the angle seam', () => {
  const start = Math.PI - 0.1;
  const next = smoothJoystickAngle(start, -Math.PI + 0.1, 1 / 60);
  assert.ok(next > start && next < Math.PI + 0.1);
});

test('joystick response is consistent across screen refresh rates', () => {
  const results = [30, 60, 120, 144].map(hz => {
    let angle = 0;
    for (let i = 0; i < hz / 2; i++) angle = smoothJoystickAngle(angle, 1, 1 / hz);
    return angle;
  });
  assert.ok(Math.max(...results) - Math.min(...results) < 0.005);
});

test('invalid frame times cannot cause an abrupt turn', () => {
  for (const dt of [0, -1, NaN, Infinity]) assert.equal(smoothJoystickAngle(0, 1, dt), 0);
  assert.ok(smoothJoystickAngle(0, Math.PI, 10) <= 5 * 0.075);
});
