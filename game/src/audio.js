// Synthesised WebAudio: a piston-engine hum that follows the throttle, ring
// chimes, a stall warbler, touchdown thuds and a little victory arpeggio.
// Everything starts on the first user gesture; M toggles mute.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, propOsc = null;
  let muted = false;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    propOsc = ctx.createOscillator(); propOsc.type = 'square';
    const propGain = ctx.createGain(); propGain.gain.value = 0.35;
    engineOsc.connect(filter); propOsc.connect(propGain); propGain.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); propOsc.start();
    return true;
  }
  function tone(freq, seconds, type = 'sine', volume = 0.16, delay = 0, slideTo = null) {
    if (!ensureContext() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + seconds + 0.02);
  }
  function noiseBurst(seconds, volume, cutoff) {
    if (!ensureContext() || muted) return;
    const frames = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource(); source.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff;
    const gain = ctx.createGain(); gain.gain.value = volume;
    source.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    source.start();
  }

  return {
    unlock() { ensureContext(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    updateEngine(throttle, speed, flying) {
      if (!ctx || !engineOsc) return;
      const target = muted || !flying ? 0 : 0.028 + throttle * 0.055;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
      const rpm = 52 + throttle * 74 + speed * 0.22;
      engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
      propOsc.frequency.setTargetAtTime(rpm * 2.02, ctx.currentTime, 0.08);
    },
    ringChime(combo = 0) {
      tone(880 + combo * 40, 0.28, 'sine', 0.18);
      tone(1320 + combo * 40, 0.42, 'sine', 0.13, 0.07);
    },
    warningBeep() { tone(1180, 0.11, 'square', 0.045); },
    scrape() { noiseBurst(0.35, 0.2, 900); },
    touchdown(hard) { noiseBurst(hard ? 0.5 : 0.28, hard ? 0.34 : 0.18, 420); tone(72, 0.3, 'sine', 0.2); },
    crash() { noiseBurst(0.9, 0.42, 620); tone(160, 0.8, 'sawtooth', 0.14, 0, 42); },
    click() { tone(660, 0.07, 'triangle', 0.1); },
    victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, i * 0.14)); },
  };
}
