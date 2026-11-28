export function createAudio() {
  let context: AudioContext | null = null, master: GainNode | null = null;
  let engineGain: GainNode | null = null, oscillator: OscillatorNode | null = null;
  let muted = false;
  function unlock() {
    if (!context) {
      context = new AudioContext(); master = context.createGain(); master.gain.value = 0.2; master.connect(context.destination);
      oscillator = context.createOscillator(); oscillator.type = 'sawtooth'; oscillator.frequency.value = 63;
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 240;
      engineGain = context.createGain(); engineGain.gain.value = 0;
      oscillator.connect(filter); filter.connect(engineGain); engineGain.connect(master); oscillator.start();
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }
  function tone(frequency: number, duration: number, delay = 0, type: OscillatorType = 'sine') {
    if (!context || !master || muted || context.state !== 'running') return;
    const source = context.createOscillator(), gain = context.createGain(), start = context.currentTime + delay;
    source.type = type; source.frequency.setValueAtTime(frequency, start);
    source.frequency.exponentialRampToValueAtTime(frequency * 0.65, start + duration);
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(0.28, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(gain); gain.connect(master); source.start(start); source.stop(start + duration + 0.02);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
  }
  return {
    unlock,
    update(thrust: boolean, speed: number) {
      if (!context || !engineGain || !oscillator) return;
      engineGain.gain.setTargetAtTime(thrust && !muted ? 0.18 : 0, context.currentTime, 0.08);
      oscillator.frequency.setTargetAtTime(55 + speed * 8, context.currentTime, 0.15);
    },
    effect(event: string) {
      if (event === 'bump') tone(110, 0.15, 0, 'triangle');
      else if (event === 'respawn') { tone(220, 0.15); tone(130, 0.2, 0.1); }
      else if (event === 'checkpoint' || event === 'finish') {
        [440, 554, 659, ...(event === 'finish' ? [880] : [])].forEach((f, i) => tone(f, 0.22, i * 0.11));
      }
    },
    mute() { muted = !muted; if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.2, context.currentTime, 0.02); return muted; },
    suspend() { if (engineGain && context) engineGain.gain.setValueAtTime(0, context.currentTime); if (context?.state === 'running') void context.suspend().catch(() => {}); },
  };
}
