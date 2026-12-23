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

  // ================= Editorial layer (matches sampathake.in) =================
  // cream paper, espresso ink, gold; Instrument Serif caps headlines, Geist Mono small caps, Geist body.
  const ED = K.ED = { paper: '#efe8dc', paper2: '#e6dccb', paper3: '#d9ccb6', ink: '#1e1611', ink2: '#3b2c22', mute: '#85745f', gold: '#b8893b', gold2: '#d6b06a', line: 'rgba(30,22,17,0.14)' };
  K.easeExpo = (t) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);            // close to cubic-bezier(.16,1,.3,1)
  K.ramp = (t, start, dur) => K.clamp((t - start) / dur, 0, 1);
  // big serif caps; rise = 0..1 slides the line up from behind a mask (the portfolio's <Rise>)
  K.serif = function (c, str, x, y, size, color, o) {
    o = o || {};
    c.save(); c.font = (o.italic ? 'italic ' : '') + size + 'px "Instrument Serif", Georgia, serif'; c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic';
    if (o.rise != null && o.rise < 1) {
      const w = c.measureText(str).width, x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
      c.beginPath(); c.rect(x0 - 10, y - size * 0.95, w + 20, size * 1.12); c.clip();
      y += (1 - K.easeExpo(o.rise)) * size * 1.05;
    }
    if (o.ls != null && 'letterSpacing' in c) c.letterSpacing = o.ls + 'px';
    c.fillStyle = color || ED.ink; c.fillText(o.upper === false ? str : str.toUpperCase(), x, y);
    c.restore();
  };
  K.caps = function (c, str, x, y, size, color, align) {
    c.save(); c.font = '500 ' + size + 'px "Geist Mono", ui-monospace, monospace'; c.textAlign = align || 'left';
    if ('letterSpacing' in c) c.letterSpacing = (size * 0.16).toFixed(1) + 'px';
    c.fillStyle = color || ED.ink2; c.fillText(String(str).toUpperCase(), x, y); c.restore();
  };
  K.sans = function (c, str, x, y, size, color, align, maxW) {
    c.save(); c.font = '400 ' + size + 'px "Geist", system-ui, sans-serif'; c.textAlign = align || 'left'; c.fillStyle = color || ED.ink2;
    if (!maxW) { c.fillText(str, x, y); c.restore(); return 1; }
    const words = String(str).split(' '); let line = '', yy = y, n = 0;
    for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); yy += size * 1.5; line = w; n++; } else line = t; }
    c.fillText(line, x, yy); c.restore(); return n + 1;
  };
  K.paperBg = function (c, W, H, t) {
    c.fillStyle = ED.paper; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W * 0.7, H * 0.3, 40, W * 0.7, H * 0.3, W * 0.8); g.addColorStop(0, 'rgba(255,250,240,.7)'); g.addColorStop(1, 'rgba(217,204,182,.35)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  // the gold sun from the portfolio's games hero
  K.goldSun = function (c, x, y, r, t) {
    const s = 1 + Math.sin((t || 0) * 0.9) * 0.02;
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.05, x, y, r * s);
    g.addColorStop(0, '#f3dba5'); g.addColorStop(0.38, '#d6b06a'); g.addColorStop(0.7, '#b8893b'); g.addColorStop(1, '#8a6326');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * s, 0, 7); c.fill();
  };
  K.hair = function (c, x1, y1, x2, y2, color) { c.save(); c.strokeStyle = color || ED.line; c.lineWidth = 1; c.beginPath(); c.moveTo(x1, y1 + 0.5); c.lineTo(x2, y2 + 0.5); c.stroke(); c.restore(); };
  // a framed "card" holding a live render of the game (draw(c) paints at full VW x VH size)
  K.deckCard = function (c, x, y, w, h, rot, VW, VH, draw, o) {
    o = o || {};
    c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(rot || 0);
    c.shadowColor = 'rgba(30,22,17,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 24;
    K.rr(c, -w / 2, -h / 2, w, h, 14); c.fillStyle = ED.paper; c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(30,22,17,.1)'; c.lineWidth = 1; c.stroke();
    const p = 8; K.rr(c, -w / 2 + p, -h / 2 + p, w - p * 2, h - p * 2, 8); c.clip();
    c.translate(-w / 2 + p, -h / 2 + p); c.scale((w - p * 2) / VW, (h - p * 2) / VH);
    draw(c);
    c.restore();
  };
  // editorial UI: ink pill with gold play circle, outline pills, paper chips
  K.EdUI = class {
    constructor(S) { this.S = S; this.btns = []; this.mouse = { x: -1, y: -1 }; this.hov = {}; }
    frame() { this.btns = []; }
    _hover(id, x, y, w, h) { const m = this.mouse, on = m.x > x && m.x < x + w && m.y > y && m.y < y + h; this.hov[id] = K.lerp(this.hov[id] || 0, on ? 1 : 0, 0.2); return this.hov[id]; }
    pill(id, label, x, y, o) {
      o = o || {}; const c = this.S.ctx, h = o.h || 50, size = o.size || 13;
      c.save(); c.font = '500 ' + size + 'px "Geist Mono", monospace'; if ('letterSpacing' in c) c.letterSpacing = (size * 0.16) + 'px';
      const tw = c.measureText(label.toUpperCase()).width; c.restore();
      const primary = o.kind !== 'outline' && o.kind !== 'paper', w = o.w || tw + (primary ? h + 40 : 48);
      if (o.align === 'center') x -= w / 2;
      const hv = this._hover(id, x, y, w, h), sc = 1 + hv * 0.03;
      c.save(); c.translate(x + w / 2, y + h / 2); c.scale(sc, sc); c.translate(-(x + w / 2), -(y + h / 2));
      K.rr(c, x, y, w, h, h / 2);
      if (primary) { c.fillStyle = o.bg || ED.ink; c.fill(); }
      else if (o.kind === 'paper') { c.fillStyle = 'rgba(239,232,220,.92)'; c.fill(); }
      else { c.fillStyle = K.alpha('#1e1611', 0.06 * hv); c.fill(); c.strokeStyle = 'rgba(30,22,17,' + (0.25 + 0.55 * hv) + ')'; c.lineWidth = 1.2; c.stroke(); }
      K.caps(c, label, x + (primary ? 24 : w / 2), y + h / 2 + size * 0.36, size, primary ? (o.fg || ED.paper) : ED.ink, primary ? 'left' : 'center');
      if (primary) { const r = h / 2 - 6, cx = x + w - r - 6 + hv * 2, cy = y + h / 2; c.fillStyle = o.dot || ED.gold; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.fillStyle = ED.ink; c.beginPath(); c.moveTo(cx - r * 0.3, cy - r * 0.42); c.lineTo(cx + r * 0.45, cy); c.lineTo(cx - r * 0.3, cy + r * 0.42); c.closePath(); c.fill(); }
      c.restore();
      this.btns.push({ id, x, y, w, h }); return w;
    }
    link(id, label, x, y, size, align) {
      const c = this.S.ctx; size = size || 12;
      c.save(); c.font = '500 ' + size + 'px "Geist Mono", monospace'; if ('letterSpacing' in c) c.letterSpacing = (size * 0.16) + 'px';
      const w = c.measureText(label.toUpperCase()).width; c.restore();
      const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      const hv = this._hover(id, x0, y - size, w, size * 1.6);
      K.caps(c, label, x0, y, size, ED.ink2, 'left');
      c.save(); c.fillStyle = ED.ink; c.fillRect(x0 + w * hv, y + 5, w * (1 - hv), 1); c.restore();
      this.btns.push({ id, x: x0, y: y - size, w, h: size * 1.8 });
    }
    hit(v) { return this.btns.find(b => v.x > b.x && v.x < b.x + b.w && v.y > b.y && v.y < b.y + b.h); }
    bind(canvas, cb) {
      canvas.addEventListener('pointermove', (e) => { const v = this.S.toView(e); this.mouse.x = v.x; this.mouse.y = v.y; });
      canvas.addEventListener('pointerdown', (e) => { const v = this.S.toView(e); this.mouse.x = v.x; this.mouse.y = v.y; const b = this.hit(v); cb(b ? b.id : null, v); });
    }
  };
  // paper screen wipe between scenes (rises up, swaps, then leaves)
  K.Wipe = class {
    constructor() { this.t = -1; this.cb = null; this.label = ''; }
    go(label, cb) { this.t = 0; this.cb = cb; this.label = label || ''; this.done = false; }
    get active() { return this.t >= 0; }
    draw(c, W, H, dt) {
      if (this.t < 0) return; this.t += dt;
      const inD = 0.45, hold = 0.18, outD = 0.55;
      let cover;
      if (this.t < inD) cover = K.easeExpo(this.t / inD);
      else { if (!this.done) { this.done = true; this.cb && this.cb(); } cover = this.t < inD + hold ? 1 : 1 - K.easeExpo((this.t - inD - hold) / outD); }
      const top = this.t < inD ? H * (1 - cover) : 0, bottom = this.t < inD ? H : H * cover;
      c.save(); c.fillStyle = ED.paper; c.fillRect(0, top, W, bottom - top);
      c.fillStyle = ED.gold; c.fillRect(0, this.t < inD ? top : bottom - 3, W, 3);
      if (this.label && cover > 0.6) { c.globalAlpha = Math.min(1, (cover - 0.6) * 3); K.serif(c, this.label, W / 2, H / 2 + 30, 92, ED.ink, { align: 'center' }); }
      c.restore();
      if (this.t > inD + hold + outD) this.t = -1;
    }
  };

  // shared editorial title screen. o: {t, VW, VH, ui, kicker, words:[a,b], blurb, scene(c), primary:{id,label}, secondary:[{id,label}], stats:[[big,small]], note}
  K.edTitle = function (c, o) {
    const { VW, VH, ui, t } = o, E = ED;
    K.paperBg(c, VW, VH, t);
    // right: sun + deck card with the live game
    const m = ui.mouse, px = m.x > 0 ? (m.x / VW - 0.5) : 0, py = m.y > 0 ? (m.y / VH - 0.5) : 0;
    const ap = K.easeExpo(K.ramp(t, 0.1, 1.1));
    K.goldSun(c, 715 + px * 10, 205 + py * 8, 150 * (0.6 + 0.4 * ap), t);
    const cw = 410, ch = cw * 9 / 16, cx = 505 + px * -14, cy = 150 + (1 - ap) * 80 + py * -10;
    c.save(); c.globalAlpha = ap;
    if (o.scene) K.deckCard(c, cx + 34, cy - 30, cw * 0.86, ch * 0.86, 0.13, VW, VH, o.sceneBack || o.scene);
    if (o.scene) K.deckCard(c, cx, cy, cw, ch, -0.05 + px * 0.03, VW, VH, o.scene);
    c.restore();
    if (o.caption) { K.caps(c, o.caption[0], cx + 8, cy + ch + 40, 10, E.gold); K.serif(c, o.caption[1], cx + 8, cy + ch + 78, 36, E.ink, { rise: K.ramp(t, 0.5, 0.9) }); }
    // left: kicker, giant serif title, blurb, buttons, stats
    const L = 64, top = 66;
    c.save(); c.globalAlpha = K.ramp(t, 0, 0.5); c.fillStyle = E.gold; c.beginPath(); c.arc(L + 3, top - 4, 3, 0, 7); c.fill(); K.caps(c, o.kicker, L + 16, top, 10, E.ink2); c.restore();
    const fs = o.size || 98;
    K.serif(c, o.words[0], L - 4, top + 16 + fs * 0.8, fs, E.ink, { rise: K.ramp(t, 0.05, 0.9) });
    K.serif(c, o.words[1], L - 4, top + 16 + fs * 1.62, fs, E.gold, { rise: K.ramp(t, 0.15, 0.9) });
    const by = top + 16 + fs * 1.62 + 38;
    c.save(); c.globalAlpha = K.ramp(t, 0.3, 0.6); const lines = K.sans(c, o.blurb, L, by, 15, E.ink2, 'left', 380); c.restore();
    const ay = by + lines * 22 + 18;
    c.save(); c.globalAlpha = K.ramp(t, 0.4, 0.6);
    let bx = L; if (o.primary) bx += ui.pill(o.primary.id, o.primary.label, bx, ay, { h: 50 }) + 12;
    (o.secondary || []).slice(0, 1).forEach(b => { bx += ui.pill(b.id, b.label, bx, ay, { kind: 'outline', h: 50, size: 11 }) + 10; });
    let lx = L; (o.secondary || []).slice(1).forEach(b => { ui.link(b.id, b.label, lx, ay + 72, 10); c.save(); c.font = '500 10px "Geist Mono", monospace'; if ('letterSpacing' in c) c.letterSpacing = '1.6px'; lx += c.measureText(b.label.toUpperCase()).width + 30; c.restore(); });
    c.restore();
    if (o.stats) {
      const sy = VH - 28; c.save(); c.globalAlpha = K.ramp(t, 0.5, 0.6); K.hair(c, L, sy - 46, L + 400, sy - 46, 'rgba(30,22,17,.2)');
      o.stats.forEach(([b, sm], i) => { K.serif(c, b, L + i * 130, sy - 8, 40, E.ink, { upper: false }); K.caps(c, sm, L + i * 130, sy + 10, 9, E.mute); });
      c.restore();
    }
    if (o.note) K.caps(c, o.note, VW - 28, VH - 22, 9, E.mute, 'right');
  };
  // editorial result / pause card over the game
  K.edCard = function (c, VW, VH, t, o) {
    const E = ED, k = K.easeExpo(K.ramp(t, 0, 0.7));
    c.fillStyle = 'rgba(30,22,17,' + (0.55 * Math.min(1, t * 3)) + ')'; c.fillRect(0, 0, VW, VH);
    const w = o.w || 520, h = o.h || 330, x = (VW - w) / 2, y = (VH - h) / 2 + (1 - k) * 60;
    c.save(); c.globalAlpha = k; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 50; c.shadowOffsetY = 30;
    K.rr(c, x, y, w, h, 18); c.fillStyle = E.paper; c.fill(); c.restore();
    c.save(); c.globalAlpha = k;
    if (o.kicker) { c.fillStyle = E.gold; c.beginPath(); c.arc(x + 40, y + 46, 3, 0, 7); c.fill(); K.caps(c, o.kicker, x + 52, y + 50, 10, E.ink2); }
    if (o.title) K.serif(c, o.title, x + 36, y + 120, o.titleSize || 72, o.titleColor || E.ink, { rise: K.ramp(t, 0.1, 0.8) });
    if (o.title2) K.serif(c, o.title2, x + 36, y + 120 + (o.titleSize || 72) * 0.85, o.titleSize || 72, E.gold, { rise: K.ramp(t, 0.18, 0.8) });
    c.restore();
    return { x, y, w, h, k };
  };
  K.edStats = function (c, x, y, w, stats, t) {
    K.hair(c, x, y - 46, x + w, y - 46, 'rgba(30,22,17,.25)');
    const n = stats.length;
    stats.forEach(([b, s], i) => { const a = K.ramp(t, 0.25 + i * 0.08, 0.5); c.save(); c.globalAlpha = a; K.serif(c, String(b), x + i * (w / n), y, 46, ED.ink, { upper: false }); K.caps(c, s, x + i * (w / n), y + 20, 9, ED.mute); c.restore(); });
  };
  // HUD chip: paper pill with caps label and serif value, sits cleanly over bright gameplay
  K.chip = function (c, x, y, label, value, o) {
    o = o || {}; const E = ED;
    c.save(); c.font = (o.vs || 30) + 'px "Instrument Serif", Georgia, serif'; const vw = c.measureText(String(value)).width; c.restore();
    c.save(); c.font = '500 9px "Geist Mono", monospace'; if ('letterSpacing' in c) c.letterSpacing = '1.4px'; const lw = c.measureText(String(label).toUpperCase()).width; c.restore();
    const w = Math.max(vw, lw) + 32, h = o.h || 56, x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
    c.save(); c.shadowColor = 'rgba(20,10,5,.3)'; c.shadowBlur = 14; c.shadowOffsetY = 6; K.rr(c, x0, y, w, h, 14); c.fillStyle = 'rgba(239,232,220,.94)'; c.fill(); c.restore();
    K.caps(c, label, x0 + 16, y + 18, 9, o.labelColor || E.mute);
    K.serif(c, value, x0 + 15, y + h - 10, o.vs || 30, o.color || E.ink, { upper: false });
    return w;
  };
  K.grain = function () { if (document.querySelector('.k-grain')) return; const g = document.createElement('div'); g.className = 'k-grain'; document.body.appendChild(g); };
  K.menuMode = (on) => document.body.classList.toggle('k-menu', !!on);
  window.K = K;
})();
