// Ember Clash audio: synthesized WebAudio effects only, no audio files.
// The context is created lazily on the first user gesture.
export function createAudio() {
  let ac = null;
  let muted = false;

  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(freq0, freq1, dur, type, vol, delay = 0) {
    if (muted) return;
    const c = ctx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ctx();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }

  return {
    ensure() { ctx(); },
    setMuted(m) { muted = m; },
    swing() { noise(0.09, 0.25, 1800); },
    hit() { tone(180, 60, 0.12, 'square', 0.3); noise(0.08, 0.35, 900); },
    block() { tone(900, 500, 0.08, 'triangle', 0.2); noise(0.05, 0.15, 3200); },
    bolt() { tone(700, 180, 0.22, 'sawtooth', 0.22); noise(0.15, 0.2, 2400); },
    jump() { tone(280, 620, 0.14, 'sine', 0.16); },
    ko() { tone(120, 30, 0.5, 'sine', 0.45); noise(0.3, 0.3, 300); },
    bell() { tone(880, 880, 0.4, 'sine', 0.25); tone(1320, 1320, 0.35, 'sine', 0.12, 0.02); },
    select() { tone(520, 780, 0.08, 'triangle', 0.2); },
  };
}
