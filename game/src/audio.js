// Gobble Heist: Hearth & Harvest — Zero-Dependency Web Audio Synth Engine
export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  let pulseAccum = 0;

  function unlock() {
    const c = ensureCtx();
    if (c && c.state === 'suspended') {
      c.resume().catch(() => {});
    }
  }

  function setMuted(m) {
    muted = Boolean(m);
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.02);
    }
  }

  function isMuted() {
    return muted;
  }

  function playEvent(name) {
    if (muted) return;
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;
    switch (name) {
      case 'gobble':
        for (let i = 0; i < 4; i++) {
          tone('sawtooth', 420 + (i % 2) * 140, 290 + i * 25, 0.065, 0.15, i * 0.055);
        }
        break;
      case 'jump':
        tone('triangle', 220, 520, 0.14, 0.20);
        break;
      case 'glide':
        noise('bandpass', 620, 1.4, 0.11, 0.12);
        tone('sine', 340, 260, 0.09, 0.07);
        break;
      case 'dash':
        noise('highpass', 900, 1.2, 0.16, 0.22);
        tone('triangle', 320, 680, 0.14, 0.16);
        break;
      case 'hide':
        noise('lowpass', 480, 1.0, 0.14, 0.18);
        tone('sine', 240, 150, 0.12, 0.12);
        break;
      case 'smoke':
        noise('bandpass', 720, 0.8, 0.34, 0.26);
        tone('sine', 190, 90, 0.18, 0.15);
        break;
      case 'corn':
        tone('sine', 660, 880, 0.09, 0.18);
        tone('triangle', 990, 1320, 0.12, 0.15, 0.06);
        break;
      case 'closeShave':
        tone('triangle', 520, 1040, 0.10, 0.20);
        tone('sine', 1040, 1560, 0.14, 0.18, 0.07);
        break;
      case 'spotted':
        tone('sawtooth', 360, 720, 0.16, 0.18);
        tone('square', 680, 860, 0.12, 0.12, 0.10);
        break;
      case 'bark':
        tone('sawtooth', 310, 145, 0.11, 0.22);
        noise('bandpass', 950, 2.2, 0.09, 0.16);
        tone('sawtooth', 340, 155, 0.10, 0.20, 0.14);
        break;
      case 'hit':
        noise('lowpass', 600, 1.0, 0.22, 0.28);
        tone('sawtooth', 210, 68, 0.24, 0.28);
        break;
      case 'ovenBurst':
        noise('lowpass', 420, 0.9, 0.30, 0.26);
        tone('triangle', 120, 55, 0.26, 0.20);
        break;
      case 'knifeSwing':
        noise('highpass', 1800, 2.0, 0.12, 0.14);
        tone('sine', 960, 440, 0.09, 0.08);
        break;
      case 'escaped':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone('triangle', f, f * 1.02, 0.22, 0.18, i * 0.09);
        });
        break;
      case 'caught':
        [392, 349.23, 311.13, 220].forEach((f, i) => {
          tone('sawtooth', f, f * 0.92, 0.22, 0.18, i * 0.11);
        });
        break;
    }
  }

  function updateChasePulse(state, dt) {
    if (muted || !ctx || ctx.state !== 'running' || !state || state.mode !== 'playing') {
      pulseAccum = 0;
      return;
    }
    const p = state.player;
    const f = state.farmer;
    const h = state.hound;
    if (!p) return;
    let dist = 99;
    if (f && f.active !== false) {
      dist = Math.min(dist, Math.hypot((f.x || 0) - p.x, (f.z || 0) - p.z));
    }
    if (h && h.active) {
      dist = Math.min(dist, Math.hypot((h.x || 0) - p.x, (h.z || 0) - p.z));
    }
    if (dist > 22) {
      pulseAccum = 0;
      return;
    }
    const danger = Math.max(0, Math.min(1, 1 - (dist - 3) / 19));
    const interval = 0.72 - danger * 0.44;
    pulseAccum += dt || 0.016;
    if (pulseAccum >= interval) {
      pulseAccum = 0;
      tone('sine', 78 + danger * 24, 46, 0.11, 0.06 + danger * 0.12);
    }
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(type, f0, f1, dur, gainPeak = 0.22, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  function noise(filterType, freq, q, dur, gainPeak = 0.18, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c || c.state !== 'running' || !noiseBuf) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const flt = c.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t0);
    flt.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.01);
  }

  return { unlock, setMuted, isMuted, playEvent, updateChasePulse };
}
