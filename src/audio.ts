/** File-based, licensed audio. No audio plays before a player gesture. */
export function createAudio() {
  const asset = (name: string) => new Audio(`${(import.meta.env?.BASE_URL ?? './')}audio/${name}.mp3`);
  const music = asset('river-music'), fire = asset('fire');
  music.loop = fire.loop = true;
  music.volume = 0.13; fire.volume = 0.2;
  const effects = new Map(['click', 'bump', 'overheat', 'ash', 'respawn', 'checkpoint', 'finish']
    .map(name => [name, Array.from({ length: 3 }, () => { const clip = asset(name); clip.volume = 0.35; return clip; })]));
  let muted = false, suspended = true, unlocked = false, burning = false, musicEnabled = true;
  const play = (clip: HTMLAudioElement) => { if (clip.paused) void clip.play().catch(() => {}); };
  function sync() {
    const silent = muted || suspended || !unlocked;
    for (const clip of [music, fire, ...[...effects.values()].flat()]) clip.muted = silent;
    if (!silent && musicEnabled) play(music); else music.pause();
    if (!silent && burning) play(fire); else fire.pause();
    if (silent) for (const pool of effects.values()) for (const clip of pool) clip.pause();
  }
  return {
    unlock() { unlocked = true; suspended = false; sync(); },
    update(thrust: boolean, intensity: number) {
      fire.volume = 0.12 + Math.max(0, Math.min(1, intensity)) * 0.16;
      if (burning !== thrust) { burning = thrust; sync(); }
    },
    effect(event: string) {
      if (muted || suspended || !unlocked) return;
      const pool = effects.get(event); if (!pool) return;
      const clip = pool.find(candidate => candidate.paused) ?? pool[0];
      clip.currentTime = 0; play(clip);
    },
    mute() { muted = !muted; sync(); return muted; },
    setMuted(value: boolean) { muted = value; sync(); },
    toggleMusic() { musicEnabled = !musicEnabled; sync(); return musicEnabled; },
    suspend() { suspended = true; burning = false; sync(); },
  };
}
