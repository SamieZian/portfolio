// Tiny synth for Trust Issues. No audio files.
window.TIAudio = (function () {
  let ctx = null, master, sfx, mus, noise, on = true, musicOn = true, song = null, next = 0, step = 0, timer = null;
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.5; sfx.connect(comp);
    mus = ctx.createGain(); mus.gain.value = 0.16; mus.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply(); timer = setInterval(tick, 50); return true;
  }
  function apply() { if (!ctx) return; master.gain.value = on ? 1 : 0; mus.gain.value = musicOn ? 0.16 : 0; }
  function tone(type, f, t, dur, g, to, bus) {
    const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a); a.connect(bus || sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(t, dur, g, type, f, to, bus) {
    const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter(); fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 900, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const a = ctx.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(a); a.connect(bus || sfx); s.start(t); s.stop(t + dur + 0.05);
  }
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function tick() {
    if (!ctx || !song) return;
    const beat = 60 / 112 / 4;
    const bass = [45, 45, 52, 45, 43, 43, 50, 43, 41, 41, 48, 41, 40, 43, 47, 43];
    const mel = [69, -1, 72, 71, 69, -1, 67, -1, 65, -1, 67, 69, 64, -1, -1, -1, 69, -1, 72, 74, 76, -1, 74, 72, 71, -1, 67, -1, 69, -1, -1, -1];
    while (next < ctx.currentTime + 0.15) {
      const s = step % 64, t = next;
      if (s % 4 === 0) { tone('sine', 120, t, 0.16, 0.7, 45, mus); }
      if (s % 8 === 4) hiss(t, 0.09, 0.35, 'highpass', 2500, null, mus);
      if (s % 2 === 1) hiss(t, 0.03, 0.12, 'highpass', 8000, null, mus);
      if (s % 4 === 0) tone('triangle', N(bass[(s / 4) | 0 % 16]), t, beat * 3, 0.35, null, mus);
      if (s % 2 === 0) { const m = mel[(s / 2) % 32]; if (m > 0) tone('square', N(m), t, beat * 1.8, 0.05, null, mus); }
      next += beat; step++;
    }
  }
  const api = {
    unlock() { if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); },
    set(o) { if ('on' in o) on = o.on; if ('music' in o) musicOn = o.music; apply(); },
    music(play) { if (!ctx) return; if (play && !song) { song = 1; next = ctx.currentTime + 0.05; step = 0; } else if (!play) song = null; },
    play(name, o) {
      if (!ctx || !on) return; const t = ctx.currentTime; o = o || {};
      switch (name) {
        case 'jump': tone('square', 330, t, 0.12, 0.12, 620); break;
        case 'land': tone('sine', 140, t, 0.1, 0.35, 60); hiss(t, 0.05, 0.12, 'lowpass', 700); break;
        case 'bonk': tone('triangle', 260, t, 0.08, 0.25, 180); break;
        case 'death': hiss(t, 0.25, 0.5, 'lowpass', 3000, 300); tone('square', 520, t, 0.45, 0.2, 70); tone('sine', 90, t + 0.02, 0.3, 0.5, 40); break;
        case 'spike': hiss(t, 0.12, 0.3, 'highpass', 5000); tone('triangle', 1400, t, 0.12, 0.15, 2200); break;
        case 'rumble': hiss(t, 0.5, 0.35, 'lowpass', 220, 120); break;
        case 'slam': hiss(t, 0.2, 0.4, 'lowpass', 600, 200); break;
        case 'thud': tone('sine', 90, t, 0.22, 0.6, 40); hiss(t, 0.15, 0.3, 'lowpass', 500); break;
        case 'door-run': tone('sine', 400, t, 0.25, 0.25, 1400); tone('sine', 600, t + 0.05, 0.2, 0.15, 1800); break;
        case 'win': [72, 76, 79, 84].forEach((m, i) => tone('square', N(m), t + i * 0.09, 0.25, 0.12)); tone('triangle', N(60), t, 0.6, 0.3); break;
        case 'plate': tone('square', o.on ? 900 : 500, t, 0.06, 0.15); break;
        case 'gate': hiss(t, 0.25, 0.25, 'bandpass', 900, 300); break;
        case 'crack': hiss(t, 0.08, 0.3, 'highpass', 2500); break;
        case 'pop': tone('sine', 300, t, 0.1, 0.3, 900); break;
        case 'plop': tone('sine', 180, t, 0.08, 0.3, 90); break;
        case 'saw': hiss(t, 0.6, 0.18, 'bandpass', 3000, 1500); break;
        case 'fake': [600, 500, 400, 300].forEach((f, i) => tone('square', f, t + i * 0.08, 0.1, 0.12)); break;
        case 'say': for (let i = 0; i < 4; i++) tone('square', 300 + Math.random() * 300, t + i * 0.055, 0.04, 0.06); break;
        case 'click': tone('square', 700, t, 0.04, 0.1); break;
        case 'clear': tone('sine', 900, t, 0.3, 0.2, 200); break;
      }
    }
  };
  return api;
})();
