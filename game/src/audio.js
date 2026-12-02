// Cinder Coast Grand Prix — audio.js
// Every sound is synthesized with WebAudio: an engine hum whose pitch
// follows the speed, a filtered-noise skid, and a two-note chime for laps
// and the finish. No audio files, and nothing starts until the player first
// presses a key or clicks, so a silent screenshot run stays silent.

export function createAudio() {
  const audio = {
    context: null,
    engineOsc: null,
    engineGain: null,
    skidSource: null,
    skidGain: null,
    skidFilter: null,
    muted: false,
    ready: false,
  };

  /** Build the graph on the first user gesture; safe to call any time. */
  audio.ensure = function ensure() {
    if (audio.ready) {
      if (audio.context && audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audio.context = ctx;
      // Engine: a sawtooth through a low-pass, quiet under the game.
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 55;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(engineFilter);
      engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(ctx.destination);
      audio.engineOsc.start();
      // Skid: looped white noise through a band-pass.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      audio.skidSource = ctx.createBufferSource();
      audio.skidSource.buffer = buffer;
      audio.skidSource.loop = true;
      audio.skidFilter = ctx.createBiquadFilter();
      audio.skidFilter.type = 'bandpass';
      audio.skidFilter.frequency.value = 900;
      audio.skidGain = ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSource.connect(audio.skidFilter);
      audio.skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(ctx.destination);
      audio.skidSource.start();
      audio.ready = true;
    } catch (err) {
      audio.ready = false;
    }
  };

  /** Engine pitch and skid loudness, called every frame while racing. */
  audio.update = function update(speed01, drifting, racing) {
    if (!audio.ready || !audio.context) return;
    const t = audio.context.currentTime;
    const volume = audio.muted || !racing ? 0 : 0.045 + speed01 * 0.05;
    audio.engineGain.gain.setTargetAtTime(volume, t, 0.08);
    audio.engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.06);
    const skid = audio.muted || !racing || !drifting ? 0 : 0.09;
    audio.skidGain.gain.setTargetAtTime(skid, t, 0.05);
  };

  /** A short two-note chime: lap crossed, or the race finished. */
  audio.chime = function chime(high) {
    if (!audio.ready || !audio.context || audio.muted) return;
    const ctx = audio.context;
    const notes = high ? [660, 880] : [523, 659];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  return audio;
}
