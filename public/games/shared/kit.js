// Honk Arcade shared kit: trendy, glossy, juicy canvas rendering + input + synth.
// Used by Honk Royale, Sneeze Sumo, Wobble Waiter and the Trust Issues restyle.
(function () {
  const K = {};
  K.INK = '#160d2e';
  K.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.rand = (a, b) => a + Math.random() * (b - a);
  K.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  K.easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  K.easeOutElastic = (t) => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;

  // ---------- colour ----------
  function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  K.shade = (hex, amt) => { const [r, g, b] = hexToRgb(hex); const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  K.alpha = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

  // ---------- canvas setup ----------
  K.setup = function (canvas, VW, VH, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const S = { ctx, VW, VH, scale: 1, offX: 0, offY: 0, dpr: 1 };
    function resize() {
      S.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth, h = window.innerHeight;
      canvas.width = Math.round(w * S.dpr); canvas.height = Math.round(h * S.dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      S.scale = Math.min(w / VW, h / VH); S.offX = (w - VW * S.scale) / 2; S.offY = (h - VH * S.scale) / 2;
    }
    window.addEventListener('resize', resize); resize();
    S.begin = (bg) => {
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.fillStyle = bg || K.INK; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(S.dpr * S.scale, 0, 0, S.dpr * S.scale, S.dpr * S.offX, S.dpr * S.offY);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();
    };
    S.end = () => ctx.restore();
    S.toView = (e) => ({ x: (e.clientX - S.offX) / S.scale, y: (e.clientY - S.offY) / S.scale });
    return S;
  };

  // ---------- shapes ----------
  K.rr = function (c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  // glossy toy-like body (Brawl Stars / Stumble Guys feel): gradient, thick ink outline, specular highlight, rim light
  K.gloss = function (c, x, y, w, h, color, o) {
    o = o || {};
    const r = o.r == null ? Math.min(w, h) / 2 : o.r, lw = o.lw == null ? Math.max(2.5, Math.min(w, h) * 0.09) : o.lw;
    c.save();
    if (o.shadow !== false) { c.fillStyle = 'rgba(10,5,30,.28)'; c.beginPath(); c.ellipse(x + w / 2, y + h + (o.shadowY || 4), w * 0.46, Math.max(3, h * 0.1), 0, 0, 7); c.fill(); }
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, K.shade(color, 0.35)); g.addColorStop(0.55, color); g.addColorStop(1, K.shade(color, -0.35));
    K.rr(c, x, y, w, h, r); c.fillStyle = g; c.fill();
    c.lineWidth = lw; c.strokeStyle = o.ink || K.INK; c.stroke();
    // rim light bottom
    c.save(); K.rr(c, x, y, w, h, r); c.clip();
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(x + w / 2, y + h * 1.05, w * 0.42, h * 0.16, 0, 0, 7); c.fill();
    // specular
    c.fillStyle = 'rgba(255,255,255,.55)'; K.rr(c, x + w * 0.16, y + h * 0.1, w * 0.36, h * 0.16, h * 0.08); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(x + w * 0.72, y + h * 0.18, w * 0.06, h * 0.05, 0, 0, 7); c.fill();
    c.restore(); c.restore();
  };
  K.glossCircle = function (c, x, y, r, color, o) {
    o = o || {};
    c.save();
    if (o.shadow !== false) { c.fillStyle = 'rgba(10,5,30,.3)'; c.beginPath(); c.ellipse(x, y + r * 0.95, r * 0.9, r * 0.28, 0, 0, 7); c.fill(); }
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, K.shade(color, 0.45)); g.addColorStop(0.5, color); g.addColorStop(1, K.shade(color, -0.4));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.lineWidth = o.lw || Math.max(2.5, r * 0.12); c.strokeStyle = o.ink || K.INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.45, r * 0.3, r * 0.17, -0.5, 0, 7); c.fill();
    c.restore();
  };
  K.glow = function (c, x, y, r, color, a) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, K.alpha(color, a == null ? 0.6 : a)); g.addColorStop(1, K.alpha(color, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  };
  // cartoon eyes that can look around, blink and emote
  K.eyes = function (c, x, y, size, o) {
    o = o || {};
    const lx = (o.lx || 0) * size * 0.25, ly = (o.ly || 0) * size * 0.25, gap = size * 0.62;
    for (const s of [-1, 1]) {
      const ex = x + s * gap / 2;
      c.fillStyle = '#fff'; c.strokeStyle = K.INK; c.lineWidth = Math.max(1.5, size * 0.11);
      c.beginPath(); c.ellipse(ex, y, size * 0.32, o.blink ? size * 0.05 : size * (o.wide ? 0.44 : 0.38), 0, 0, 7); c.fill(); c.stroke();
      if (o.x) { c.beginPath(); c.moveTo(ex - size * 0.16, y - size * 0.16); c.lineTo(ex + size * 0.16, y + size * 0.16); c.moveTo(ex + size * 0.16, y - size * 0.16); c.lineTo(ex - size * 0.16, y + size * 0.16); c.stroke(); continue; }
      if (!o.blink) {
        c.fillStyle = K.INK; c.beginPath(); c.arc(ex + lx, y + ly, size * (o.wide ? 0.12 : 0.17), 0, 7); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + lx - size * 0.06, y + ly - size * 0.07, size * 0.05, 0, 7); c.fill();
      }
      if (o.angry) { c.strokeStyle = K.INK; c.lineWidth = size * 0.13; c.beginPath(); c.moveTo(ex - s * size * 0.32, y - size * 0.52); c.lineTo(ex + s * size * 0.12, y - size * 0.34); c.stroke(); }
    }
  };

  // ---------- text ----------
  K.font = (size) => size + 'px "Lilita One", "Arial Black", sans-serif';
  K.text = function (c, str, x, y, size, fill, o) {
    o = o || {};
    c.save(); c.font = K.font(size); c.textAlign = o.align || 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    if (o.rot) { c.translate(x, y); c.rotate(o.rot); x = 0; y = 0; }
    const lw = o.lw == null ? Math.max(4, size * 0.2) : o.lw;
    if (o.shadow !== false) { c.fillStyle = K.INK; c.strokeStyle = K.INK; c.lineWidth = lw; c.strokeText(str, x, y + size * 0.1); c.fillText(str, x, y + size * 0.1); }
    c.lineWidth = lw; c.strokeStyle = o.ink || K.INK; c.strokeText(str, x, y);
    if (Array.isArray(fill)) { const g = c.createLinearGradient(0, y - size * 0.8, 0, y); g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]); c.fillStyle = g; } else c.fillStyle = fill || '#fff';
    c.fillText(str, x, y);
    if (o.shine !== false && size >= 28) { c.save(); c.globalAlpha = 0.35; c.fillStyle = '#fff'; c.beginPath(); c.rect(x - 2000, y - size * 0.72, 4000, size * 0.22); c.clip(); c.fillText(str, x, y); c.restore(); }
    c.restore();
  };
  K.small = function (c, str, x, y, size, color, align) { c.save(); c.font = '600 ' + size + 'px "Fredoka", sans-serif'; c.textAlign = align || 'center'; c.fillStyle = color || '#fff'; c.fillText(str, x, y); c.restore(); };

  // ---------- backgrounds ----------
  K.neonBg = function (c, W, H, t, a, b, o) {
    o = o || {};
    const g = c.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, a); g.addColorStop(1, b);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // soft light blobs
    for (let i = 0; i < 4; i++) {
      const x = W * (0.2 + 0.25 * i) + Math.sin(t * 0.3 + i * 2) * 60, y = H * (0.3 + 0.2 * Math.sin(i * 1.7)) + Math.cos(t * 0.25 + i) * 40;
      K.glow(c, x, y, 260, o.glow || '#ffffff', 0.08);
    }
    // sparkles
    if (o.sparkles !== false) {
      c.save(); c.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 40; i++) { const x = (i * 197.3 + t * 8 * (1 + i % 3)) % W, y = (i * 83.7) % H, s = 1 + ((i * 7) % 3) * 0.6, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); c.globalAlpha = tw * 0.6; c.fillRect(x, y, s, s); }
      c.restore();
    }
  };
  K.vignette = function (c, W, H, a) { const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,3,25,' + (a || 0.45) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); };

  // ---------- particles ----------
  K.Particles = class {
    constructor() { this.list = []; }
    burst(x, y, n, o) {
      o = o || {};
      for (let i = 0; i < n; i++) {
        const a = o.angle != null ? o.angle + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * Math.PI * 2;
        const s = (o.speed || 300) * (0.35 + Math.random() * 0.75);
        this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (o.life || 0.7) * (0.6 + Math.random() * 0.7), t: 0, r: (o.size || 5) * (0.5 + Math.random()), color: Array.isArray(o.color) ? K.pick(o.color) : (o.color || '#fff'), g: o.gravity == null ? 600 : o.gravity, drag: o.drag || 0, shape: o.shape || 'dot', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, glow: !!o.glow });
      }
    }
    confetti(x, y, n) { this.burst(x, y, n, { speed: 520, life: 1.6, size: 6, gravity: 500, drag: 1.5, shape: 'rect', color: ['#ffd23f', '#ff4d8d', '#3df5ff', '#7cff6b', '#b56bff'] }); }
    update(dt) {
      for (const p of this.list) { p.t += dt; p.vy += p.g * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
      this.list = this.list.filter(p => p.t < p.life);
    }
    draw(c) {
      for (const p of this.list) {
        const k = 1 - p.t / p.life;
        c.save(); c.globalAlpha = Math.min(1, k * 1.5);
        if (p.glow) c.globalCompositeOperation = 'lighter';
        c.fillStyle = p.color; c.translate(p.x, p.y); c.rotate(p.rot);
        if (p.shape === 'rect') c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        else if (p.shape === 'ring') { c.strokeStyle = p.color; c.lineWidth = 3 * k; c.beginPath(); c.arc(0, 0, p.r * (2 - k) * 3, 0, 7); c.stroke(); }
        else if (p.shape === 'star') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? p.r * 0.45 : p.r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill(); }
        else if (p.shape === 'puff') { c.globalAlpha = k * 0.7; c.beginPath(); c.arc(0, 0, p.r * (1.8 - k * 0.8), 0, 7); c.fill(); }
        else { c.beginPath(); c.arc(0, 0, p.r * (0.4 + 0.6 * k), 0, 7); c.fill(); }
        c.restore();
      }
    }
  };
  // floating score texts
  K.Pops = class {
    constructor() { this.list = []; }
    add(text, x, y, color, size) { this.list.push({ text, x, y, color: color || '#fff', size: size || 30, t: 0 }); }
    update(dt) { for (const p of this.list) p.t += dt; this.list = this.list.filter(p => p.t < 1.1); }
    draw(c) { for (const p of this.list) { const s = p.t < 0.15 ? K.easeOutBack(p.t / 0.15) : 1; c.save(); c.globalAlpha = Math.min(1, (1.1 - p.t) * 3); c.translate(p.x, p.y - p.t * 50); c.scale(s, s); K.text(c, p.text, 0, 0, p.size, p.color, { shine: false }); c.restore(); } }
  };

  // ---------- UI buttons (canvas) ----------
  K.UI = class {
    constructor(S) { this.S = S; this.btns = []; this.mouse = { x: -1, y: -1 }; this.onClick = null; this.pressT = {}; }
    frame() { this.btns = []; }
    button(id, label, x, y, w, h, color, o) {
      o = o || {};
      const c = this.S.ctx, m = this.mouse, hov = m.x > x && m.x < x + w && m.y > y && m.y < y + h;
      const pt = this.pressT[id] || 0, push = hov ? 3 : 0;
      c.save();
      K.rr(c, x, y + 7, w, h, h * 0.32); c.fillStyle = K.INK; c.fill();
      K.rr(c, x, y + push, w, h, h * 0.32);
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, K.shade(color, 0.3)); g.addColorStop(1, K.shade(color, -0.2));
      c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = K.INK; c.stroke();
      c.save(); K.rr(c, x, y + push, w, h, h * 0.32); c.clip(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x, y + push, w, h * 0.42); c.restore();
      K.text(c, label, x + w / 2, y + push + h / 2 + (o.size || 26) * 0.35, o.size || 26, '#fff', { shine: false, lw: 6, shadow: false });
      c.restore();
      this.btns.push({ id, x, y, w, h });
      return hov;
    }
    hit(v) { return this.btns.find(b => v.x > b.x && v.x < b.x + b.w && v.y > b.y && v.y < b.y + b.h); }
    bind(canvas, cb) {
      canvas.addEventListener('pointermove', (e) => { const v = this.S.toView(e); this.mouse.x = v.x; this.mouse.y = v.y; });
      canvas.addEventListener('pointerdown', (e) => { const v = this.S.toView(e); this.mouse.x = v.x; this.mouse.y = v.y; const b = this.hit(v); if (b) cb(b.id, v); else cb(null, v); });
    }
  };

  // ---------- input ----------
  K.Keys = class {
    constructor(onPress) {
      this.down = {}; this.was = {};
      window.addEventListener('keydown', (e) => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault(); if (!e.repeat && onPress) onPress(e.code); this.down[e.code] = true; });
      window.addEventListener('keyup', (e) => { this.down[e.code] = false; });
      window.addEventListener('blur', () => { this.down = {}; });
    }
    pressed(code) { const p = this.down[code] && !this.was[code]; return p; }
    endFrame() { this.was = Object.assign({}, this.down); }
  };
  // on-screen touch stick + buttons (DOM), only shown on touch devices
  K.isTouch = () => matchMedia('(pointer: coarse)').matches;
  K.TouchPad = class {
    constructor(buttons) {
      this.stick = { x: 0, y: 0, active: false }; this.btn = {};
      const wrap = document.createElement('div'); wrap.className = 'k-touch'; document.body.appendChild(wrap); this.wrap = wrap;
      const base = document.createElement('div'); base.className = 'k-stick'; const knob = document.createElement('div'); knob.className = 'k-knob'; base.appendChild(knob); wrap.appendChild(base);
      let id = null, cx = 0, cy = 0;
      base.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; base.setPointerCapture(id); const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); });
      const move = (e) => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } this.stick = { x: dx / m, y: dy / m, active: true }; knob.style.transform = `translate(${dx}px,${dy}px)`; };
      base.addEventListener('pointermove', move);
      const up = (e) => { if (e.pointerId !== id) return; id = null; this.stick = { x: 0, y: 0, active: false }; knob.style.transform = ''; };
      base.addEventListener('pointerup', up); base.addEventListener('pointercancel', up);
      (buttons || []).forEach((b, i) => {
        const el = document.createElement('button'); el.className = 'k-btn'; el.textContent = b.label; el.style.background = b.color || '#ff4d8d'; el.style.bottom = (24 + (b.row || 0) * 96) + 'px'; el.style.right = (24 + (b.col || 0) * 104) + 'px';
        wrap.appendChild(el);
        const on = (e) => { e.preventDefault(); this.btn[b.id] = true; el.classList.add('down'); }, off = (e) => { e.preventDefault(); this.btn[b.id] = false; el.classList.remove('down'); };
        el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
      });
      if (K.isTouch()) document.body.classList.add('touch');
    }
    show(on) { this.wrap.style.display = on && K.isTouch() ? 'block' : 'none'; }
  };
  K.touchCSS = `.k-touch{display:none;position:fixed;inset:0;pointer-events:none;z-index:5}.k-stick{position:absolute;left:28px;bottom:28px;width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.14);border:4px solid rgba(255,255,255,.35);pointer-events:auto;touch-action:none}.k-knob{position:absolute;left:38px;top:38px;width:56px;height:56px;border-radius:50%;background:linear-gradient(#fff,#cfc6ff);border:4px solid #160d2e}.k-btn{position:absolute;width:92px;height:92px;border-radius:50%;border:4px solid #160d2e;color:#fff;font:20px "Lilita One",sans-serif;box-shadow:0 6px 0 #160d2e;pointer-events:auto;touch-action:none;text-shadow:0 2px 0 #160d2e}.k-btn.down{transform:translateY(4px);box-shadow:0 2px 0 #160d2e;filter:brightness(1.2)}`;

  // ---------- synth ----------
  K.Synth = class {
    constructor(saveObj) {
      this.save = saveObj || { on: true, music: true }; this.ctx = null; this.song = null;
    }
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = this.ctx = new AC(); this.master = c.createGain(); this.master.connect(c.destination);
        const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.connect(this.master);
        this.sfx = c.createGain(); this.sfx.gain.value = 0.5; this.sfx.connect(comp);
        this.mus = c.createGain(); this.mus.connect(comp);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.apply(); setInterval(() => this.tick(), 50);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    apply() { if (!this.ctx) return; this.master.gain.value = this.save.on ? 1 : 0; this.mus.gain.value = this.save.music ? 0.15 : 0; }
    get t() { return this.ctx ? this.ctx.currentTime : 0; }
    tone(type, f, t, dur, g, to, bus) {
      if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
      a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(a); a.connect(bus || this.sfx); o.start(t); o.stop(t + dur + 0.05);
    }
    hiss(t, dur, g, type, f, to, bus) {
      if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const fl = c.createBiquadFilter(); fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 900, t);
      if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
      const a = c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(a); a.connect(bus || this.sfx); s.start(t); s.stop(t + dur + 0.05);
    }
    // song: {bpm, bass:[midi...16], lead:[midi or -1 ...32], hat:true}
    music(song) { if (!this.ctx) { this.pending = song; return; } if (this.song === song) return; this.song = song; this.step = 0; this.next = this.ctx.currentTime + 0.05; }
    tick() {
      if (this.pending && this.ctx) { const p = this.pending; this.pending = null; this.music(p); }
      const sg = this.song; if (!this.ctx || !sg) return;
      const beat = 60 / sg.bpm / 4, N = (n) => 440 * Math.pow(2, (n - 69) / 12);
      while (this.next < this.ctx.currentTime + 0.15) {
        const s = this.step, t = this.next;
        if (s % 4 === 0) this.tone('sine', 130, t, 0.18, 0.8, 42, this.mus);
        if (s % 8 === 4) this.hiss(t, 0.12, 0.4, 'highpass', 1800, null, this.mus);
        if (sg.hat !== false && s % 2 === 1) this.hiss(t, 0.03, 0.14, 'highpass', 8000, null, this.mus);
        const b = sg.bass[Math.floor(s / 2) % sg.bass.length]; if (s % 2 === 0 && b > 0) this.tone('triangle', N(b), t, beat * 1.7, 0.4, null, this.mus);
        const m = sg.lead[s % sg.lead.length]; if (m > 0) this.tone(sg.leadType || 'square', N(m), t, beat * 1.6, 0.055, null, this.mus);
        this.next += beat; this.step++;
      }
    }
  };
  K.SAVE = function (key, defaults) {
    const TEST = /[?&](test|bot)/.test(location.search);
    const data = Object.assign({}, defaults);
    try { Object.assign(data, JSON.parse(localStorage.getItem(key) || '{}')); } catch (e) {}
    data.persist = function () { if (TEST) return; try { const o = Object.assign({}, data); delete o.persist; localStorage.setItem(key, JSON.stringify(o)); } catch (e) {} };
    return data;
  };
  window.K = K;
})();
