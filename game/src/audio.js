// audio.js — every sound is synthesized with WebAudio, so the game ships
// no audio files and stays fully offline. Created lazily on first user
// gesture (browsers block audio before that).

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, durSec, type = 'sine', gain = 0.12, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + durSec);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durSec + 0.02);
  }

  function noise(durSec, gain = 0.15, lowpass = 1200) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * durSec));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    kick(power = 1) { tone(160 + 60 * power, 0.09, 'triangle', 0.16); noise(0.06, 0.08, 900); },
    pass() { tone(300, 0.07, 'sine', 0.1, 420); },
    bounce() { tone(120, 0.05, 'sine', 0.06); },
    whistle(long = false) {
      tone(2350, long ? 0.55 : 0.18, 'square', 0.05);
      setTimeout(() => tone(2350, long ? 0.55 : 0.18, 'square', 0.05), long ? 620 : 220);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.05), 1240);
    },
    goalCheer() {
      noise(1.4, 0.22, 2400);
      tone(523, 0.22, 'triangle', 0.1);
      setTimeout(() => tone(659, 0.22, 'triangle', 0.1), 140);
      setTimeout(() => tone(784, 0.4, 'triangle', 0.12), 280);
    },
    click() { tone(660, 0.05, 'sine', 0.07); },
  };
}
