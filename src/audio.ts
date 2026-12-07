export function createAudio() {
  let context: AudioContext | null = null, master: GainNode | null = null;
  let engineGain: GainNode | null = null, fireFilter: BiquadFilterNode | null = null;
  let muted = false, previousGain = -1, previousFrequency = -1;
  function unlock() {
    if (!context) {
      context = new AudioContext(); master = context.createGain(); master.gain.value = 0.2; master.connect(context.destination);
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      fireFilter = context.createBiquadFilter(); fireFilter.type = 'lowpass'; fireFilter.frequency.value = 1400;
      engineGain = context.createGain(); engineGain.gain.value = 0;
      noise.connect(fireFilter); fireFilter.connect(engineGain); engineGain.connect(master); noise.start();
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
    update(thrust: boolean, intensity: number) {
      if (!context || !engineGain || !fireFilter || context.state !== 'running') return;
      const gain = thrust && !muted ? 0.12 + intensity * 0.25 : 0;
      const frequency = 450 + intensity * 1500;
      if (gain !== previousGain) {
        engineGain.gain.setTargetAtTime(gain, context.currentTime, 0.06); previousGain = gain;
      }
      if (frequency !== previousFrequency) {
        fireFilter.frequency.setTargetAtTime(frequency, context.currentTime, 0.12); previousFrequency = frequency;
      }
    },
    effect(event: string) {
      if (event === 'bump') tone(110, 0.15, 0, 'triangle');
      else if (event === 'overheat') { tone(180, 0.13, 0, 'triangle'); tone(95, 0.2, 0.12, 'triangle'); }
      else if (event === 'ash') { tone(90, 0.2, 0, 'sawtooth'); tone(160, 0.08, 0.08, 'triangle'); }
      else if (event === 'respawn') { tone(220, 0.15); tone(130, 0.2, 0.1); }
      else if (event === 'checkpoint' || event === 'finish') {
        [440, 554, 659, ...(event === 'finish' ? [880] : [])].forEach((f, i) => tone(f, 0.22, i * 0.11));
      }
    },
    mute() { muted = !muted; if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.2, context.currentTime, 0.02); return muted; },
    setMuted(value: boolean) { muted = value; if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.2, context.currentTime, 0.02); },
    suspend() { previousGain = -1; previousFrequency = -1; if (engineGain && context) engineGain.gain.setValueAtTime(0, context.currentTime); if (context?.state === 'running') void context.suspend().catch(() => {}); },
  };
}
