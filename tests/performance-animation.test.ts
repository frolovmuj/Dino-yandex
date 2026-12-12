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

test('sample audio stays silent before input, pauses during suspension, and honors mute on resume', () => {
  const original = globalThis.Audio;
  const clips: { paused: boolean; muted: boolean; src: string }[] = [];
  class Clip {
    paused = true; muted = false; currentTime = 0; volume = 0; loop = false;
    src: string;
    constructor(src: string) { this.src = src; clips.push(this); }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
  }
  globalThis.Audio = Clip as unknown as typeof Audio;
  try {
    const audio = createAudio();
    audio.update(true, 0.5); audio.effect('checkpoint');
    assert.ok(clips.every(clip => clip.paused), 'no playback before the first gesture');
    audio.unlock();
    assert.ok(clips.some(clip => clip.src.endsWith('river-music.mp3') && !clip.paused));
    audio.effect('checkpoint');
    assert.ok(clips.some(clip => clip.src.endsWith('checkpoint.mp3') && !clip.paused));
    audio.suspend();
    audio.update(true, 0.5);
    assert.ok(clips.every(clip => clip.paused), 'background and ad pauses stop all clips');
    audio.setMuted(true); audio.unlock();
    assert.ok(clips.every(clip => clip.paused && clip.muted), 'platform mute survives resume');
    audio.setMuted(false);
    assert.ok(clips.some(clip => !clip.paused && !clip.muted));
  } finally { globalThis.Audio = original; }
});
