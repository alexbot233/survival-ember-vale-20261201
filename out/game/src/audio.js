// audio.js — tiny WebAudio synth. Every sound is generated here: no files, no network.
// The context stays asleep until the first click or key, as browsers require.

const SOUND_NAMES = [
  'ui', 'chop', 'mine', 'pick', 'craft', 'build', 'eat', 'cook', 'fire',
  'swing', 'hit', 'hurt', 'bite', 'howl', 'growl', 'death', 'pickup',
];

function makeAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let volume = 0.26;

  function ensure() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);
      const length = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let last = 0;
      let seed = 0x2545f491;
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 4294967296) * 2 - 1;
        last = last * 0.82 + white * 0.18;
        data[i] = last;
      }
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone({ freq, end = freq, dur = 0.15, type = 'sine', vol = 0.3, delay = 0 }) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.16, vol = 0.22, freq = 900, type = 'lowpass', delay = 0, q = 0.8 }) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0, 0, dur + 0.02);
  }

  function play(name) {
    if (muted) return;
    switch (name) {
      case 'ui':
        tone({ freq: 520, end: 690, dur: 0.07, type: 'triangle', vol: 0.12 });
        break;
      case 'chop':
        noise({ dur: 0.12, vol: 0.26, freq: 700 });
        tone({ freq: 150, end: 82, dur: 0.12, type: 'square', vol: 0.1 });
        break;
      case 'mine':
        noise({ dur: 0.09, vol: 0.2, freq: 2600, type: 'highpass' });
        tone({ freq: 240, end: 170, dur: 0.15, type: 'square', vol: 0.09 });
        break;
      case 'pick':
        tone({ freq: 680, end: 900, dur: 0.09, type: 'sine', vol: 0.16 });
        noise({ dur: 0.06, vol: 0.1, freq: 1800, type: 'highpass' });
        break;
      case 'craft':
        tone({ freq: 392, dur: 0.16, type: 'triangle', vol: 0.22 });
        tone({ freq: 587, dur: 0.2, type: 'triangle', vol: 0.2, delay: 0.1 });
        noise({ dur: 0.1, vol: 0.12, freq: 1800, type: 'highpass', delay: 0.02 });
        break;
      case 'build':
        tone({ freq: 110, end: 70, dur: 0.24, type: 'square', vol: 0.16 });
        tone({ freq: 440, dur: 0.18, type: 'triangle', vol: 0.14, delay: 0.08 });
        noise({ dur: 0.18, vol: 0.12, freq: 500 });
        break;
      case 'eat':
        noise({ dur: 0.12, vol: 0.16, freq: 420 });
        tone({ freq: 300, end: 420, dur: 0.1, type: 'sine', vol: 0.1, delay: 0.04 });
        break;
      case 'cook':
        noise({ dur: 0.32, vol: 0.12, freq: 5200, type: 'highpass' });
        tone({ freq: 740, dur: 0.12, type: 'sine', vol: 0.12, delay: 0.16 });
        break;
      case 'fire':
        noise({ dur: 0.3, vol: 0.14, freq: 800 });
        tone({ freq: 180, end: 120, dur: 0.2, type: 'sine', vol: 0.07 });
        break;
      case 'swing':
        noise({ dur: 0.13, vol: 0.12, freq: 1500, type: 'bandpass', q: 0.7 });
        break;
      case 'hit':
        noise({ dur: 0.12, vol: 0.26, freq: 1000 });
        tone({ freq: 120, end: 55, dur: 0.16, type: 'square', vol: 0.16 });
        break;
      case 'hurt':
        tone({ freq: 200, end: 92, dur: 0.28, type: 'sawtooth', vol: 0.18 });
        noise({ dur: 0.12, vol: 0.16, freq: 700 });
        break;
      case 'bite':
        noise({ dur: 0.1, vol: 0.3, freq: 1500, type: 'highpass' });
        tone({ freq: 270, end: 88, dur: 0.24, type: 'sawtooth', vol: 0.17 });
        noise({ dur: 0.22, vol: 0.12, freq: 480, type: 'lowpass', delay: 0.02 });
        break;
      case 'howl':
        tone({ freq: 420, end: 300, dur: 0.55, type: 'sine', vol: 0.11 });
        tone({ freq: 560, end: 390, dur: 0.7, type: 'sine', vol: 0.07, delay: 0.12 });
        break;
      case 'growl':
        tone({ freq: 92, end: 64, dur: 0.5, type: 'sawtooth', vol: 0.07 });
        break;
      case 'death':
        tone({ freq: 330, end: 220, dur: 0.5, type: 'sine', vol: 0.18 });
        tone({ freq: 220, end: 82, dur: 1.1, type: 'triangle', vol: 0.2, delay: 0.24 });
        break;
      case 'pickup':
        tone({ freq: 660, dur: 0.1, type: 'triangle', vol: 0.15 });
        tone({ freq: 990, dur: 0.14, type: 'triangle', vol: 0.12, delay: 0.06 });
        break;
      default:
        break;
    }
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function setMuted(next) {
    muted = next;
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function toggle() {
    setMuted(!muted);
    return muted;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master && !muted) master.gain.value = volume;
  }

  return { play, unlock, toggle, setMuted, setVolume, get muted() { return muted; }, names: SOUND_NAMES };
}

export const audio = makeAudio();
