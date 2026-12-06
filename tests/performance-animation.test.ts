import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { createHouseModel } from '../src/scene/house-model.ts';
import { createAudio } from '../src/audio.ts';

test('allocation-free house lights keep their base colors and reuse emissive colors', () => {
  const engine = new NullEngine(), scene = new Scene(engine);
  try {
    const house = createHouseModel(scene);
    const material = scene.getMaterialByName('house bulb 0') as StandardMaterial;
    const emissive = material.emissiveColor;
    for (let frame = 0; frame < 600; frame++) {
      house.update(1 / 60);
      assert.equal(material.emissiveColor, emissive);
      assert.ok(emissive.r >= 0.35 && emissive.r <= 1, 'twinkle must not multiply the original palette color in place');
    }
  } finally { scene.dispose(); engine.dispose(); }
});

test('audio skips unchanged automation and all updates while suspended, then restores fire on resume', () => {
  const original = globalThis.AudioContext;
  const events: string[] = [];
  const parameter = (name: string) => ({ value: 0,
    setTargetAtTime() { events.push(name); }, setValueAtTime() {},
  });
  class Context {
    state = 'running'; currentTime = 0; sampleRate = 8; destination = {};
    createGain() { return { gain: parameter('gain'), connect() {} }; }
    createBiquadFilter() { return { type: '', frequency: parameter('frequency'), connect() {} }; }
    createBuffer() { return { getChannelData: () => new Float32Array(8) }; }
    createBufferSource() { return { buffer: null, loop: false, connect() {}, start() {} }; }
    async suspend() { this.state = 'suspended'; }
    async resume() { this.state = 'running'; }
  }
  globalThis.AudioContext = Context as unknown as typeof AudioContext;
  try {
    const audio = createAudio(); audio.unlock(); audio.update(true, 0.5);
    assert.deepEqual(events, ['gain', 'frequency']);
    for (let i = 0; i < 120; i++) audio.update(true, 0.5);
    assert.equal(events.length, 2);
    audio.suspend();
    for (let i = 0; i < 120; i++) audio.update(false, 0);
    assert.equal(events.length, 2, 'suspended audio must not accumulate scheduled events');
    audio.unlock(); audio.update(true, 0.5);
    assert.deepEqual(events, ['gain', 'frequency', 'gain', 'frequency']);
    audio.mute(); audio.update(true, 0.5);
    assert.equal(events.at(-1), 'gain');
  } finally { globalThis.AudioContext = original; }
});
