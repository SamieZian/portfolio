// All sound is synthesized with the Web Audio API: no audio files to download.
// Music: a small step sequencer with a different groove per world. SFX: cartoon foley and gibberish voices.
window.RR = window.RR || {};

RR.Audio = (function () {
  let ctx = null, master, musicBus, sfxBus, engine = null, noiseBuf = null;
  const save = () => RR.Save.data;
  let musicTimer = null, step = 0, nextTime = 0, song = null, pending = null, gestured = false;

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
    return true;
  }
  function applyVolumes() {
    if (!ctx) return;
    const s = save();
    master.gain.value = s.muted ? 0 : 1;
    musicBus.gain.value = 0.22 * (s.music == null ? 0.7 : s.music);
    sfxBus.gain.value = 0.5 * (s.sfx == null ? 0.9 : s.sfx);
  }
  function unlock() { gestured = true; if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); if (pending) { const p = pending; pending = null; playMusic(p); } }

  function osc(type, freq, t0, dur, gain, bus, opts) {
    if (!ctx) return null;
    opts = opts || {};
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + (opts.glide || dur));
    if (opts.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = opts.vib; lg.gain.value = opts.vibDepth || 20; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = o;
    if (opts.filter) { const f = ctx.createBiquadFilter(); f.type = opts.filter; f.frequency.value = opts.ff || 1000; f.Q.value = opts.q || 1; if (opts.fto) f.frequency.exponentialRampToValueAtTime(opts.fto, t0 + dur); o.connect(f); node = f; }
    node.connect(g); g.connect(bus || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }
  function noise(t0, dur, gain, ftype, freq, bus, fto) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype || 'lowpass'; f.frequency.setValueAtTime(freq || 800, t0);
    if (fto) f.frequency.exponentialRampToValueAtTime(fto, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const now = () => ctx ? ctx.currentTime : 0;
  const ok = () => ctx && !save().muted;

  // ---------------- music ----------------
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONGS = {
    // root notes per bar (MIDI), scale degrees for the melody, tempo
    menu: { bpm: 112, bars: [48, 53, 55, 48], scale: [0, 2, 4, 7, 9, 12], lead: 'square', swing: 0.12 },
    1: { bpm: 126, bars: [50, 50, 55, 57], scale: [0, 3, 5, 7, 10, 12], lead: 'square', swing: 0.1 },
    2: { bpm: 118, bars: [45, 52, 50, 52], scale: [0, 2, 4, 7, 9, 12], lead: 'triangle', swing: 0.14 },
    3: { bpm: 134, bars: [43, 46, 48, 41], scale: [0, 3, 5, 6, 7, 10], lead: 'sawtooth', swing: 0.05 },
    win: { bpm: 140, bars: [48, 53], scale: [0, 4, 7, 12], lead: 'square', swing: 0 }
  };
  // simple deterministic melody per song
  function melodyNote(sg, i) { const pat = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 3, 4, 5, 4, 2, 0]; return sg.scale[pat[i % pat.length] % sg.scale.length]; }

  function scheduleStep(t) {
    const sg = song, bar = Math.floor(step / 16) % sg.bars.length, s16 = step % 16, root = sg.bars[bar];
    const beat = 60 / sg.bpm / 4;
    const sw = (s16 % 2) ? beat * sg.swing : 0, tt = t + sw;
    // drums
    if (s16 % 4 === 0) osc('sine', 120, tt, 0.18, 0.9, musicBus, { to: 40, glide: 0.12 });
    if (s16 % 8 === 4) noise(tt, 0.14, 0.5, 'highpass', 1500, musicBus);
    if (s16 % 2 === 1) noise(tt, 0.04, 0.18, 'highpass', 7000, musicBus);
    // bass (offbeat bounce)
    if (s16 % 4 === 0 || s16 % 4 === 3) osc('triangle', NOTE(root - 12 + (s16 % 4 === 3 ? 7 : 0)), tt, beat * 1.6, 0.55, musicBus);
    // chord stabs
    if (s16 % 8 === 2 || s16 % 8 === 6) [0, 4, 7].forEach(iv => osc('square', NOTE(root + 12 + iv), tt, beat * 0.9, 0.05, musicBus, { filter: 'lowpass', ff: 1800 }));
    // lead melody
    if (s16 % 2 === 0 && (step % 32) < 28) {
      const n = root + 12 + melodyNote(sg, step / 2);
      osc(sg.lead, NOTE(n), tt, beat * 1.7, sg.lead === 'sawtooth' ? 0.06 : 0.1, musicBus, { filter: 'lowpass', ff: 2600, vib: 6, vibDepth: 3 });
    }
  }
  function tick() {
    if (!ctx || !song) return;
    const beat = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.15) { scheduleStep(nextTime); nextTime += beat; step++; }
  }
  function playMusic(key) {
    if (!gestured) { pending = key; return; }
    if (!init()) return;
    if (song === SONGS[key]) return;
    song = SONGS[key]; step = 0; nextTime = ctx.currentTime + 0.05;
    if (!musicTimer) musicTimer = setInterval(tick, 40);
  }
  function stopMusic() { song = null; }

  // ---------------- voices (gibberish) ----------------
  function voice(pitch, t0, dur, vowels, gain) {
    if (!ok()) return;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t0);
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 7; lg.gain.value = pitch * 0.04; l.connect(lg); lg.connect(o.frequency);
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain || 0.5, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const V = { a: [800, 1200], e: [500, 1900], i: [300, 2300], o: [500, 900], u: [350, 700] };
    vowels.forEach((v, i) => { const tt = t0 + dur * i / vowels.length; f1.frequency.setValueAtTime(V[v][0], tt); f2.frequency.setValueAtTime(V[v][1], tt); });
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(sfxBus);
    o.start(t0); l.start(t0); o.stop(t0 + dur + 0.05); l.stop(t0 + dur + 0.05);
    return o;
  }

  const api = {
    unlock, applyVolumes, playMusic, stopMusic,
    get muted() { return !!save().muted; },
    setMuted(m) { save().muted = m; RR.Save.save(); applyVolumes(); },
    setVolume(kind, v) { save()[kind] = v; RR.Save.save(); applyVolumes(); },
    startEngine() {
      if (!gestured || !init() || engine) return;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 42; o2.frequency.value = 21;
      f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 11; lg.gain.value = 0.04; lfo.connect(lg); lg.connect(g.gain);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(sfxBus); o.start(); o2.start(); lfo.start();
      engine = { o, o2, f, g, lfo };
    },
    updateEngine(speed, throttle) {
      if (!engine) return;
      const t = ctx.currentTime, base = 40 + Math.min(speed, 12) * 7 + (throttle ? 14 : 0);
      engine.o.frequency.setTargetAtTime(base, t, 0.08); engine.o2.frequency.setTargetAtTime(base / 2, t, 0.08);
      engine.lfo.frequency.setTargetAtTime(9 + speed * 1.4, t, 0.1);
      engine.g.gain.setTargetAtTime(save().muted ? 0 : (throttle ? 0.16 : 0.08), t, 0.1);
      engine.f.frequency.setTargetAtTime(300 + speed * 40, t, 0.1);
    },
    stopEngine() { if (!engine) return; try { engine.o.stop(); engine.o2.stop(); engine.lfo.stop(); } catch (e) {} engine = null; },
    honk() { if (!ok()) return; const t = now(); [370, 466].forEach(f => osc('square', f, t, 0.32, 0.18, sfxBus, { filter: 'lowpass', ff: 1500 })); osc('square', 370, t + 0.36, 0.2, 0.16, sfxBus, { filter: 'lowpass', ff: 1500 }); },
    click() { if (!ok()) return; osc('sine', 700, now(), 0.07, 0.4, sfxBus, { to: 1100, glide: 0.05 }); },
    hover() { if (!ok()) return; osc('sine', 900, now(), 0.04, 0.12); },
    bump(strength) { if (!ok()) return; const t = now(), s = Math.min(1, strength || 0.5); osc('sine', 90 + s * 40, t, 0.15, 0.35 + s * 0.4, sfxBus, { to: 45 }); noise(t, 0.08, 0.2 * s, 'lowpass', 600); },
    boing() { if (!ok()) return; osc('sine', 180, now(), 0.35, 0.4, sfxBus, { to: 520, glide: 0.12, vib: 18, vibDepth: 40 }); },
    crash() { if (!ok()) return; const t = now(); noise(t, 0.5, 0.8, 'lowpass', 2200, sfxBus, 200); osc('square', 110, t, 0.3, 0.3, sfxBus, { to: 40 }); },
    crumble() { if (!ok()) return; const t = now(); for (let i = 0; i < 5; i++) noise(t + i * 0.05, 0.12, 0.35, 'bandpass', 500 + i * 120); },
    splash() { if (!ok()) return; noise(now(), 0.3, 0.35, 'highpass', 2500, sfxBus, 600); },
    coconut() { if (!ok()) return; const t = now(); osc('triangle', 520, t, 0.08, 0.5); osc('triangle', 380, t + 0.05, 0.1, 0.4); },
    moo() { if (!ok()) return; const t = now(); osc('sawtooth', 130, t, 0.7, 0.3, sfxBus, { to: 95, glide: 0.6, filter: 'lowpass', ff: 700, vib: 5, vibDepth: 6, attack: 0.1 }); },
    scream(pitch) { if (!ok()) return; const t = now(), p = pitch || 520; voice(p, t, 0.9, ['a', 'a', 'a', 'o'], 0.55); const o = voice(p * 1.02, t, 0.9, ['a', 'a'], 0.2); if (o) o.frequency.exponentialRampToValueAtTime(p * 1.4, t + 0.9); },
    wheee(pitch) { if (!ok()) return; const t = now(), o = voice((pitch || 300), t, 0.6, ['i', 'i', 'e'], 0.35); if (o) o.frequency.exponentialRampToValueAtTime((pitch || 300) * 1.6, t + 0.6); },
    mumble(pitch) { if (!ok()) return; const t = now(), vs = ['a', 'e', 'o', 'u', 'i']; for (let i = 0; i < 3; i++) voice((pitch || 220) * (0.9 + Math.random() * 0.3), t + i * 0.11, 0.1, [vs[Math.floor(Math.random() * 5)]], 0.3); },
    yay(pitch) { if (!ok()) return; const t = now(), o = voice(pitch || 330, t, 0.45, ['e', 'a', 'i'], 0.4); if (o) o.frequency.exponentialRampToValueAtTime((pitch || 330) * 1.5, t + 0.3); },
    smooth() { if (!ok()) return; const t = now(); [784, 988, 1175].forEach((f, i) => osc('triangle', f, t + i * 0.05, 0.18, 0.18)); },
    star(i) { if (!ok()) return; const t = now(); osc('triangle', 660 * Math.pow(1.26, i), t, 0.35, 0.3); osc('sine', 1320 * Math.pow(1.26, i), t + 0.05, 0.3, 0.12); },
    tick() { if (!ok()) return; osc('square', 1400, now(), 0.025, 0.06); },
    win() { if (!ok()) return; const t = now(); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => osc('square', f, t + i * 0.1, 0.18, 0.14, sfxBus, { filter: 'lowpass', ff: 3000 })); },
    fail() { if (!ok()) return; const t = now(); [392, 370, 349, 262].forEach((f, i) => osc('triangle', f, t + i * 0.18, 0.3, 0.3, sfxBus, { vib: i === 3 ? 6 : 0, vibDepth: 10 })); },
    whoosh() { if (!ok()) return; noise(now(), 0.35, 0.3, 'bandpass', 400, sfxBus, 2500); },
    achievement() { if (!ok()) return; const t = now(); [880, 1109, 1319, 1760].forEach((f, i) => osc('triangle', f, t + i * 0.07, 0.25, 0.2)); }
  };
  return api;
})();
