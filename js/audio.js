// THE SILENCE — procedural horror sound engine (Web Audio, no files)
const rand = (a, b) => a + Math.random() * (b - a);

// An original, slightly-off lullaby (MIDI note, beats). 0 = rest.
const LULLABY = [
  [76, 1], [72, 1], [71, 1], [69, 2], [64, 1], [65, 1], [64, 1], [62, 1], [64, 3], [0, 1],
  [69, 1], [72, 1], [71, 1], [69, 1], [68, 2], [64, 2], [69, 4], [0, 2],
  [72, 1], [74, 1], [72, 1], [71, 1], [69, 2], [67, 1], [65, 1], [64, 3], [0, 1],
  [65, 1], [64, 1], [62, 1], [60, 1], [59, 2], [63, 2], [64, 4], [0, 3],
];

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bpm = 52;
    this.heartVol = 0.55;
    this.humOn = false;
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(4, 2.4);
    const wet = ctx.createGain(); wet.gain.value = 0.7;
    this.reverb.connect(wet).connect(this.master);

    this.noiseBuf = this.makeNoise(3);
    this.startHeart();
  }

  get t() { return this.ctx.currentTime; }

  impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  makeNoise(sec) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  noise() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    s.loopStart = rand(0, 1); s.loopEnd = s.loopStart + 1.8;
    return s;
  }

  // route a node to the master with an amount of reverb
  out(node, wet = 0.3, pan = 0) {
    let n = node;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); n = p;
    }
    n.connect(this.master);
    if (wet > 0) { const g = this.ctx.createGain(); g.gain.value = wet; n.connect(g).connect(this.reverb); }
    return n;
  }

  env(g, at, peak, a, hold, r) {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + a);
    g.gain.setValueAtTime(peak, at + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + a + hold + r);
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m || this.dead ? 0 : 0.9, this.t, 0.15);
  }

  suspend(s) { if (this.ctx) s ? this.ctx.suspend() : this.ctx.resume(); }

  // ---------------- ambience ----------------
  startAmbience() {
    const ctx = this.ctx;
    if (!ctx || this.amb) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.t);
    g.gain.exponentialRampToValueAtTime(0.12, this.t + 5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 150; lp.Q.value = 5;
    lp.connect(g);
    [[41.2, 'sawtooth', 0.5], [41.55, 'sawtooth', 0.5], [58.27, 'triangle', 0.35], [82.4 * 1.006, 'sine', 0.25]].forEach(([f, type, v]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v;
      o.connect(og).connect(lp); o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoG = ctx.createGain(); lfoG.gain.value = 70;
    lfo.connect(lfoG).connect(lp.frequency); lfo.start();

    // wind
    const wn = this.noise();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.9;
    const wg = ctx.createGain(); wg.gain.value = 0.05;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.09;
    const wlg = ctx.createGain(); wlg.gain.value = 260;
    wl.connect(wlg).connect(bp.frequency); wl.start();
    wn.connect(bp).connect(wg); wn.start();
    this.out(wg, 0.5);
    this.out(g, 0.35);
    this.amb = { g, lp, wg };
  }

  setTension(p) {
    this.bpm = 52 + p * 68;
    if (!this.amb) return;
    this.amb.lp.frequency.setTargetAtTime(140 + p * 320, this.t, 1.5);
    if (!this.silenced) this.amb.g.gain.setTargetAtTime(0.11 + p * 0.09, this.t, 1.5);
  }

  silence(sec = 4) {
    if (!this.amb) return;
    this.silenced = true;
    this.amb.g.gain.setTargetAtTime(0.008, this.t, 0.1);
    this.amb.wg.gain.setTargetAtTime(0.004, this.t, 0.1);
    const prev = this.heartVol; this.heartVol = 1;
    setTimeout(() => {
      this.silenced = false; this.heartVol = prev;
      this.amb.g.gain.setTargetAtTime(0.14, this.t, 2);
      this.amb.wg.gain.setTargetAtTime(0.05, this.t, 2);
    }, sec * 1000);
  }

  // ---------------- heartbeat ----------------
  startHeart() {
    if (this.heartTimer) return;
    this.nextBeat = this.t + 0.2;
    this.heartTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.nextBeat < this.t) this.nextBeat = this.t + 0.05;
      while (this.nextBeat < this.t + 0.3) {
        this.thump(this.nextBeat, 1);
        this.thump(this.nextBeat + 0.21, 0.65);
        this.nextBeat += 60 / this.bpm;
      }
    }, 90);
  }

  thump(at, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(72, at); o.frequency.exponentialRampToValueAtTime(36, at + 0.16);
    const g = ctx.createGain();
    this.env(g, at, Math.max(0.0002, 0.55 * v * this.heartVol), 0.012, 0.02, 0.2);
    o.connect(g).connect(this.master);
    o.start(at); o.stop(at + 0.3);
  }

  // ---------------- humming lullaby ----------------
  hum(on) {
    if (!this.ctx) return;
    if (on === this.humOn) return;
    this.humOn = on;
    if (!on) {
      clearInterval(this.humTimer); this.humTimer = null;
      if (this.humBus) this.humBus.gain.setTargetAtTime(0.0001, this.t, 0.05);
      return;
    }
    const ctx = this.ctx;
    this.humBus = ctx.createGain(); this.humBus.gain.value = 1;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = 2;
    this.humBus.connect(lp);
    this.humPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (this.humPan) { lp.connect(this.humPan); this.out(this.humPan, 0.9); } else this.out(lp, 0.9);
    this.humIdx = 0;
    this.humNext = this.t + 0.3;
    const beat = 0.64;
    this.humTimer = setInterval(() => {
      if (!this.humOn) return;
      while (this.humNext < this.t + 0.4) {
        const [m, b] = LULLABY[this.humIdx % LULLABY.length];
        if (m) this.humNote(this.humNext, m, b * beat);
        this.humNext += b * beat;
        this.humIdx++;
      }
      if (this.humPan) this.humPan.pan.setTargetAtTime(Math.sin(this.t * 0.3) * 0.8, this.t, 0.5);
    }, 120);
  }

  humNote(at, midi, dur) {
    const ctx = this.ctx;
    const f = 440 * Math.pow(2, (midi - 69) / 12) * Math.pow(2, rand(-22, 22) / 1200); // off-key
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.06, at + 0.14);
    g.gain.setTargetAtTime(0.0001, at + dur * 0.8, 0.12);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.1;
    const vg = ctx.createGain(); vg.gain.value = f * 0.009;
    vib.connect(vg);
    [1, 1.005, 0.5].forEach((m, i) => {
      const o = ctx.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle';
      o.frequency.value = f * m; vg.connect(o.frequency);
      const og = ctx.createGain(); og.gain.value = i === 2 ? 0.4 : 0.6;
      o.connect(og).connect(g);
      o.start(at); o.stop(at + dur + 0.8);
    });
    vib.start(at); vib.stop(at + dur + 0.8);
    g.connect(this.humBus);
  }

  // ---------------- one-shots ----------------
  whisper() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const s = this.noise();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 7;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    const n = 4 + Math.floor(Math.random() * 6);
    let at = t;
    for (let i = 0; i < n; i++) {
      const d = rand(0.08, 0.22);
      bp.frequency.setValueAtTime(rand(1800, 5200), at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(rand(0.15, 0.35), at + d * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      at += d + rand(0.02, 0.12);
    }
    s.connect(hp).connect(bp).connect(g);
    this.out(g, 0.6, rand(-0.95, 0.95));
    s.start(t); s.stop(at + 0.2);
  }

  scratch(len = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const s = this.noise();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    let at = t;
    while (at < t + len) {
      const d = rand(0.05, 0.14);
      bp.frequency.setValueAtTime(rand(2000, 6000), at);
      bp.frequency.linearRampToValueAtTime(rand(1500, 5000), at + d);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(rand(0.25, 0.5), at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      at += d + rand(0.01, 0.08);
    }
    s.connect(hp).connect(bp).connect(g);
    this.out(g, 0.3, rand(-0.5, 0.5));
    s.start(t); s.stop(at + 0.1);
  }

  boom(at, v = 0.9) {
    if (!this.ctx) return;
    at = at ?? this.t;
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(28, at + 0.9);
    const g = ctx.createGain(); this.env(g, at, v, 0.005, 0.05, 1.4);
    o.connect(g); this.out(g, 0.5);
    o.start(at); o.stop(at + 1.6);
  }

  stinger() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    this.boom(t, 0.8);
    // dissonant string-like cluster swell
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    [311, 329.6, 466, 493.9, 622].forEach(f => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      o.frequency.linearRampToValueAtTime(f * 0.97, t + 2.5);
      o.connect(lp); o.start(t); o.stop(t + 2.7);
    });
    lp.connect(g); this.out(g, 0.7);
  }

  screech() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    this.boom(t, 1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    g.gain.setValueAtTime(0.5, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    const ws = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 6); }
    ws.curve = curve;
    const trem = ctx.createOscillator(); trem.frequency.value = 13;
    const tg = ctx.createGain(); tg.gain.value = 60;
    trem.connect(tg); trem.start(t); trem.stop(t + 1.8);
    [523, 739, 1108, 1479, 1975, 2637].forEach(f0 => {
      const f = f0 * rand(0.97, 1.03);
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.6, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.12);
      o.frequency.exponentialRampToValueAtTime(f * 0.85, t + 1.5);
      tg.connect(o.detune);
      const og = ctx.createGain(); og.gain.value = 0.16;
      o.connect(og).connect(ws);
      o.start(t); o.stop(t + 1.8);
    });
    const n = this.noise();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    const ng = ctx.createGain(); ng.gain.value = 0.35;
    n.connect(hp).connect(ng).connect(ws); n.start(t); n.stop(t + 1.8);
    ws.connect(g); this.out(g, 0.4);
  }

  creak() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    let at = t;
    o.frequency.setValueAtTime(70, t);
    while (at < t + 2.2) { o.frequency.setValueAtTime(rand(55, 140), at); at += rand(0.015, 0.05); }
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 4;
    bp.frequency.linearRampToValueAtTime(600, t + 2.2);
    const g = ctx.createGain(); this.env(g, t, 0.35, 0.2, 1.4, 0.6);
    o.connect(bp).connect(g); this.out(g, 0.6);
    o.start(t); o.stop(t + 2.4);
    this.boom(t + 2.1, 0.6);
  }

  buzz(ms = 800) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t, d = ms / 1000;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 120;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 360; bp.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    for (let at = t; at < t + d; at += rand(0.03, 0.09)) g.gain.setValueAtTime(Math.random() < 0.5 ? 0.0001 : rand(0.03, 0.07), at);
    g.gain.setValueAtTime(0.0001, t + d);
    o.connect(bp).connect(g); this.out(g, 0.2);
    o.start(t); o.stop(t + d + 0.05);
  }

  powerDown() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(18, t + 1.4);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = ctx.createGain(); this.env(g, t, 0.25, 0.01, 0.3, 1.1);
    o.connect(lp).connect(g); this.out(g, 0.3);
    o.start(t); o.stop(t + 1.6);
    this.boom(t, 0.7);
  }

  thunder() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const n = this.noise();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    lp.frequency.exponentialRampToValueAtTime(120, t + 3.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.4, t + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
    n.connect(lp).connect(g); this.out(g, 0.6);
    n.start(t); n.stop(t + 4.4);
  }

  knock(delay = 0, v = 0.7, pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, at = this.t + delay;
    const n = this.noise();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    const g = ctx.createGain(); this.env(g, at, v, 0.002, 0.01, 0.12);
    n.connect(lp).connect(g); this.out(g, 0.35, pan);
    n.start(at); n.stop(at + 0.2);
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(160, at); o.frequency.exponentialRampToValueAtTime(70, at + 0.1);
    const og = ctx.createGain(); this.env(og, at, v * 0.8, 0.002, 0.01, 0.15);
    o.connect(og); this.out(og, 0.35, pan);
    o.start(at); o.stop(at + 0.2);
  }

  match() {
    if (!this.ctx) return;
    this.scratch(0.25);
    const ctx = this.ctx, t = this.t + 0.2;
    const n = this.noise();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6;
    const g = ctx.createGain(); this.env(g, t, 0.3, 0.03, 0.3, 1.2);
    n.connect(bp).connect(g); this.out(g, 0.2);
    n.start(t); n.stop(t + 1.8);
  }

  footsteps(count = 6) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (let i = 0; i < count; i++) {
      const at = this.t + 0.4 + i * 0.85 + rand(-0.05, 0.05);
      const v = 0.15 + (i / count) * 0.6; // getting closer
      const n = this.noise();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380 + i * 60;
      const g = ctx.createGain(); this.env(g, at, v, 0.005, 0.02, 0.18);
      n.connect(lp).connect(g); this.out(g, 0.5, (i % 2 ? 0.25 : -0.25));
      n.start(at); n.stop(at + 0.3);
      // floorboard creak on some steps
      if (i % 3 === 2) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rand(90, 130), at);
        o.frequency.linearRampToValueAtTime(rand(60, 90), at + 0.35);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 5;
        const og = ctx.createGain(); this.env(og, at, v * 0.3, 0.05, 0.15, 0.2);
        o.connect(bp).connect(og); this.out(og, 0.5);
        o.start(at); o.stop(at + 0.5);
      }
    }
  }
  // ---------------- THE SILENCE additions ----------------
  // radios tuned to static, all over the house. level 0..1
  radio(level) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.rad) {
      const n = this.noise();
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2400; pk.gain.value = 9;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const crackle = ctx.createGain(); crackle.gain.value = 1;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 7.3;
      const lg = ctx.createGain(); lg.gain.value = 0.25; lfo.connect(lg).connect(crackle.gain); lfo.start();
      n.connect(hp).connect(pk).connect(crackle).connect(g); n.start();
      this.out(g, 0.15);
      this.rad = { g };
    }
    this.rad.g.gain.setTargetAtTime(Math.max(0.0001, level * 0.22), this.t, level ? 0.04 : 0.01);
  }

  // a radio clicking off
  click() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const n = this.noise();
    const g = ctx.createGain(); this.env(g, t, 0.5, 0.001, 0.004, 0.03);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    n.connect(hp).connect(g); this.out(g, 0.3);
    n.start(t); n.stop(t + 0.1);
  }

  // an old flash camera: whine, pop, shutter
  shutter() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = this.t;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(7800, t + 0.9);
    const og = ctx.createGain(); this.env(og, t, 0.05, 0.3, 0.4, 0.1);
    o.connect(og); this.out(og, 0.2); o.start(t); o.stop(t + 1.2);
    [1.0, 1.07].forEach((d, i) => {
      const n = this.noise();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = i ? 3200 : 1800; bp.Q.value = 1.2;
      const g = ctx.createGain(); this.env(g, t + d, i ? 0.5 : 0.9, 0.001, 0.01, 0.06);
      n.connect(bp).connect(g); this.out(g, 0.4);
      n.start(t + d); n.stop(t + d + 0.2);
    });
    this.boom(t + 1.0, 0.5);
  }

  // true dead air: everything stops, even your heart
  deadAir(on) {
    if (!this.ctx) return;
    this.dead = on;
    this.master.gain.setTargetAtTime(on ? 0 : (this.muted ? 0 : 0.9), this.t, on ? 0.02 : 0.08);
  }

  // someone else humming along — lower, slower, wrong
  hum2(on) {
    if (!this.ctx) return;
    clearInterval(this.hum2Timer);
    if (!on) { if (this.hum2Bus) this.hum2Bus.gain.setTargetAtTime(0.0001, this.t, 0.1); return; }
    const ctx = this.ctx;
    this.hum2Bus = ctx.createGain(); this.hum2Bus.gain.value = 1;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    this.hum2Bus.connect(lp);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = -0.85; lp.connect(p); this.out(p, 1); } else this.out(lp, 1);
    let i = 0, next = this.t + 0.5;
    this.hum2Timer = setInterval(() => {
      while (next < this.t + 0.5) {
        const [m, b] = LULLABY[i % LULLABY.length];
        if (m) {
          const at = next, dur = b * 0.9, f = 440 * Math.pow(2, (m - 81) / 12) * Math.pow(2, rand(-60, 60) / 1200);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.08, at + 0.2);
          g.gain.setTargetAtTime(0.0001, at + dur * 0.85, 0.15);
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
          o.frequency.linearRampToValueAtTime(f * 0.97, at + dur);
          o.connect(g).connect(this.hum2Bus); o.start(at); o.stop(at + dur + 0.6);
        }
        next += b * 0.9; i++;
      }
    }, 150);
  }

  // you, humming: a soft voice-like tone while you hold
  you(on) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.youV) {
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      [196, 196 * 1.004, 98].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f;
        const vib = ctx.createOscillator(); vib.frequency.value = 4.6;
        const vg = ctx.createGain(); vg.gain.value = 2.2; vib.connect(vg).connect(o.frequency); vib.start();
        o.connect(lp); o.start();
      });
      lp.connect(g); this.out(g, 0.6);
      this.youV = g;
    }
    this.youV.gain.setTargetAtTime(on ? 0.07 : 0.0001, this.t, on ? 0.08 : 0.04);
  }
}
