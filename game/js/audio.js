// audio.js — a tiny WebAudio synth: no audio files, every sound is oscillators and
// filtered noise made on the spot. Thrust rumble, scan pings, a discovery chime.

export function createAudio() {
  let ctx = null;
  let thrustGain = null;
  let lastPing = 0;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      thrustGain = ctx.createGain();
      thrustGain.gain.value = 0;
      noise.connect(filter).connect(thrustGain).connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
  }

  function setThrust(on) {
    if (!ctx || !thrustGain) return;
    thrustGain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.09);
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.12) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  function scanPing(progress) {
    if (!ctx) return;
    const now = performance.now();
    if (now - lastPing < 210) return;
    lastPing = now;
    tone(520 + progress * 520, 0, 0.14, 'sine', 0.07);
  }

  return {
    unlock, setThrust, scanPing,
    discoveryChime() { tone(523, 0, 0.35); tone(659, 0.09, 0.35); tone(784, 0.18, 0.5); tone(1046, 0.27, 0.6, 'sine', 0.1); },
    mineClink() { tone(1180, 0, 0.07, 'square', 0.05); tone(880, 0.05, 0.08, 'square', 0.04); },
    clunk() { tone(120, 0, 0.22, 'sawtooth', 0.14); tone(70, 0.02, 0.3, 'sine', 0.16); },
    uiClick() { tone(740, 0, 0.06, 'sine', 0.06); },
  };
}
