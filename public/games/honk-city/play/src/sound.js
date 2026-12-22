// Synthesized audio (no files): city music, engine, honk, crowd voices, crashes, coins.
export class Sound {
  constructor(save) { this.save = save; this.ctx = null; this.gestured = false; this.pendingSong = null; this.song = null; }
  init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.connect(comp); this.sfxBus = c.createGain(); this.sfxBus.connect(comp);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.volumes(); setInterval(() => this.tick(), 40);
    return true;
  }
  volumes() { if (!this.ctx) return; const s = this.save.data; this.master.gain.value = s.muted ? 0 : 1; this.musicBus.gain.value = 0.2 * s.music; this.sfxBus.gain.value = 0.55 * s.sfx; }
  unlock() { this.gestured = true; if (!this.init()) return; if (this.ctx.state === 'suspended') this.ctx.resume(); this.volumes(); if (this.pendingSong) { const p = this.pendingSong; this.pendingSong = null; this.music(p); } }
  setPaused(p) { if (!this.ctx) return; this.musicBus.gain.value = p ? 0.05 : 0.2 * this.save.data.music; if (this.eng) this.eng.g.gain.value = 0; }
  get ok() { return this.ctx && !this.save.data.muted; }
  now() { return this.ctx.currentTime; }
  osc(type, f, t0, dur, gain, opts, bus) {
    if (!this.ctx) return null; opts = opts || {}; const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + (opts.glide || dur));
    if (opts.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = opts.vib; lg.gain.value = opts.vd || 15; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + (opts.a || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let n = o; if (opts.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = opts.lp; o.connect(fl); n = fl; }
    n.connect(g); g.connect(bus || this.sfxBus); o.start(t0); o.stop(t0 + dur + 0.05); return o;
  }
  burst(t0, dur, gain, type, f, fto, bus) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 800, t0); if (fto) fl.frequency.exponentialRampToValueAtTime(fto, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(bus || this.sfxBus); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  voice(pitch, dur, vowels, gain) {
    if (!this.ok) return null; const c = this.ctx, t0 = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t0);
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 7; lg.gain.value = pitch * 0.05; l.connect(lg); lg.connect(o.frequency);
    const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain || 0.4, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const V = { a: [800, 1200], e: [500, 1900], i: [300, 2300], o: [500, 900], u: [350, 700] };
    vowels.forEach((v, i) => { const tt = t0 + dur * i / vowels.length; f1.frequency.setValueAtTime(V[v][0], tt); f2.frequency.setValueAtTime(V[v][1], tt); });
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.sfxBus); o.start(t0); l.start(t0); o.stop(t0 + dur + 0.05); l.stop(t0 + dur + 0.05);
    return o;
  }
  // ---------- music ----------
  music(key) {
    if (!this.gestured) { this.pendingSong = key; return; }
    if (!this.init()) return;
    const SONGS = {
      city: { bpm: 122, bars: [48, 45, 41, 43], scale: [0, 2, 4, 7, 9, 12, 14], lead: 'square' },
      menu: { bpm: 100, bars: [48, 53, 50, 55], scale: [0, 4, 7, 9, 12], lead: 'triangle' }
    };
    if (this.song === SONGS[key]) return; this.song = SONGS[key]; this.step = 0; this.next = this.ctx.currentTime + 0.05;
  }
  tick() {
    if (!this.ctx || !this.song) return; const sg = this.song, beat = 60 / sg.bpm / 4, N = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const pat = [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 4, 6, 5, 4, 2, 0];
    while (this.next < this.ctx.currentTime + 0.15) {
      const t = this.next, s = this.step % 16, bar = Math.floor(this.step / 16) % sg.bars.length, root = sg.bars[bar];
      if (s % 4 === 0) this.osc('sine', 110, t, 0.2, 0.9, { to: 40, glide: 0.12 }, this.musicBus);
      if (s % 8 === 4) this.burst(t, 0.14, 0.45, 'highpass', 1600, null, this.musicBus);
      if (s % 2 === 1) this.burst(t, 0.04, 0.15, 'highpass', 7000, null, this.musicBus);
      if (s % 4 === 0 || s % 4 === 3) this.osc('triangle', N(root - 12 + (s % 4 === 3 ? 7 : 0)), t, beat * 1.6, 0.5, {}, this.musicBus);
      if (s % 8 === 2 || s % 8 === 6) [0, 4, 7].forEach(iv => this.osc('square', N(root + 12 + iv), t, beat * 0.8, 0.045, { lp: 1800 }, this.musicBus));
      if (s % 2 === 0 && (this.step % 64) < 56) this.osc(sg.lead, N(root + 12 + sg.scale[pat[(this.step / 2) % 16] % sg.scale.length]), t, beat * 1.6, 0.08, { lp: 2600, vib: 6, vd: 3 }, this.musicBus);
      this.next += beat; this.step++;
    }
  }
  // ---------- engine ----------
  startEngine() {
    if (!this.gestured || !this.init() || this.eng) return; const c = this.ctx;
    const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 45; o2.frequency.value = 22; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 12; lg.gain.value = 0.03; lfo.connect(lg); lg.connect(g.gain);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfxBus); o.start(); o2.start(); lfo.start();
    // tyre screech layer
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 6; const sg = c.createGain(); sg.gain.value = 0;
    s.connect(sf); sf.connect(sg); sg.connect(this.sfxBus); s.start();
    this.eng = { o, o2, f, g, lfo, sg };
  }
  stopEngine() { if (!this.eng) return; this.eng.g.gain.value = 0; this.eng.sg.gain.value = 0; }
  engine(speed, throttle, boost, drift) {
    if (!this.eng) { if (this.gestured) this.startEngine(); return; }
    const t = this.ctx.currentTime, e = this.eng, base = 42 + Math.min(speed, 34) * 4.2 + (throttle ? 12 : 0) + (boost ? 25 : 0);
    e.o.frequency.setTargetAtTime(base, t, 0.08); e.o2.frequency.setTargetAtTime(base / 2, t, 0.08); e.lfo.frequency.setTargetAtTime(10 + speed, t, 0.1);
    e.g.gain.setTargetAtTime(this.save.data.muted ? 0 : throttle ? 0.13 : 0.06, t, 0.1); e.f.frequency.setTargetAtTime(320 + speed * 30, t, 0.1);
    e.sg.gain.setTargetAtTime(drift ? 0.12 : 0, t, 0.05);
  }
  // ---------- sfx ----------
  honk() { if (!this.ok) return; const t = this.now(); [370, 466].forEach(f => this.osc('square', f, t, 0.3, 0.16, { lp: 1500 })); this.osc('square', 370, t + 0.34, 0.2, 0.14, { lp: 1500 }); }
  scream(p, g) { if (!this.ok) return; const o = this.voice(p || 480, 0.8, ['a', 'a', 'o'], g || 0.5); if (o) o.frequency.exponentialRampToValueAtTime((p || 480) * 1.35, this.now() + 0.8); }
  mumble(p) { if (!this.ok) return; const vs = ['a', 'e', 'o', 'u']; for (let i = 0; i < 3; i++) setTimeout(() => this.voice((p || 200) * (0.9 + Math.random() * 0.3), 0.1, [vs[Math.floor(Math.random() * 4)]], 0.3), i * 110); }
  thud(s) { if (!this.ok) return; const t = this.now(); this.osc('sine', 120, t, 0.2, 0.4 + (s || 0.5) * 0.4, { to: 45 }); this.burst(t, 0.1, 0.25, 'lowpass', 700); }
  crash(s) { if (!this.ok) return; const t = this.now(); this.burst(t, 0.35, 0.5 * (s || 0.5) + 0.2, 'lowpass', 2500, 300); this.osc('square', 90, t, 0.2, 0.2, { to: 40 }); }
  clonk(kind) {
    if (!this.ok) return; const t = this.now();
    if (kind === 'cone' || kind === 'bin') { this.osc('triangle', kind === 'cone' ? 320 : 180, t, 0.18, 0.4, { to: 120 }); this.burst(t, 0.12, 0.2, 'bandpass', 1200); }
    else if (kind === 'lamp' || kind === 'hydrant') { [523, 1046, 1568].forEach((f, i) => this.osc('sine', f, t + i * 0.01, 0.9, 0.12)); }
    else if (kind === 'fruit') { this.osc('sine', 600 + Math.random() * 300, t, 0.08, 0.3, { to: 300 }); }
    else { this.burst(t, 0.2, 0.4, 'lowpass', 900); this.osc('square', 140, t, 0.12, 0.15, { to: 60 }); }
  }
  pickup() { if (!this.ok) return; const t = this.now(); [523, 659, 784].forEach((f, i) => this.osc('triangle', f, t + i * 0.06, 0.18, 0.22)); }
  cash() { if (!this.ok) return; const t = this.now(); [988, 1319].forEach((f, i) => this.osc('square', f, t + i * 0.07, 0.15, 0.12, { lp: 4000 })); }
}
