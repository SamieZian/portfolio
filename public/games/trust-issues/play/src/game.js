// Trust Issues: rendering, input, menus, saving. The rules live in sim.js.
(function () {
  const Sim = window.TISim, LEVELS = window.TI_LEVELS, A = window.TIAudio;
  const T = Sim.T, VW = 960, VH = 540;
  const WORLDS = [
    { name: "Don't Trust It", sky: ['#ff6fb5', '#4b1d8c'], tile: '#2a1450', top: '#ffd23f', glow: '#ff4dd8', far: '#ff9ad5' },
    { name: 'Bodies Are Tools', sky: ['#22d3c5', '#0b2a5b'], tile: '#0c1e3d', top: '#7cff6b', glow: '#3df5ff', far: '#9ff7ff' },
    { name: 'Trust No One', sky: ['#ff8a3d', '#5a0f6e'], tile: '#260b3a', top: '#ff4d8d', glow: '#ff7a3d', far: '#ffc08a' },
    { name: 'No Mercy', sky: ['#ff4d5e', '#1a0208'], tile: '#170610', top: '#ff3d5a', glow: '#ff6b6b', far: '#ffb0b8', hard: true }
  ];
  const DEATH_LINES = ['Oof.', 'Skill issue.', 'Trust no floor.', 'That was rude.', 'Again?', 'Classic.', 'The level is laughing.', 'Bonk.', 'Your body might be useful.', 'Worth it?', 'Speedrun of dying.', 'Nice try.'];
  const CAUSE_LINES = { spike: ['Pointy!', 'Ouch, pointy.'], fall: ['Bye!', 'Long way down.'], squish: ['Pancake!', 'Flat. Very flat.'], saw: ['Sliced.', 'Bzzzt.'], fake: ['LOL. Fake door.'] };
  const ROASTS = [[0, 'Zero deaths? Suspicious.'], [1, 'Barely trolled.'], [3, 'Not bad. The floor is annoyed.'], [6, 'The floor says hi.'], [10, 'Your bodies built a small village.'], [20, 'Legend. Of dying.'], [40, 'Please send help.']];

  // ---------- save ----------
  const SAVE_KEY = 'trust_issues_v1';
  let save = { unlocked: 1, best: {}, bestTime: {}, totalDeaths: 0, on: true, music: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
  const TEST = /[?&]test/.test(location.search);
  const persist = () => { if (TEST) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
  A.set({ on: save.on, music: save.music });

  // ---------- canvas ----------
  const cv = document.getElementById('game'), cx = cv.getContext('2d');
  let scale = 1, offX = 0, offY = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    scale = Math.min(w / VW, h / VH); offX = (w - VW * scale) / 2; offY = (h - VH * scale) / 2;
  }
  window.addEventListener('resize', resize); resize();

  // ---------- input ----------
  const keys = {}; let jumpWas = false;
  const touch = { l: false, r: false, j: false };
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true; A.unlock(); onKey(e.code);
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'play') state = 'pause'; });
  function bindTouch(id, k) {
    const el = document.getElementById(id);
    const on = (e) => { e.preventDefault(); A.unlock(); touch[k] = true; el.classList.add('down'); };
    const off = (e) => { e.preventDefault(); touch[k] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  }
  bindTouch('t-left', 'l'); bindTouch('t-right', 'r'); bindTouch('t-jump', 'j');
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  function readInput() {
    const l = keys.ArrowLeft || keys.KeyA || touch.l, r = keys.ArrowRight || keys.KeyD || touch.r;
    const jump = !!(keys.ArrowUp || keys.KeyW || keys.Space || touch.j);
    const inp = { l, r, jump, jumpPressed: jump && !jumpWas }; jumpWas = jump; return inp;
  }

  // ---------- state ----------
  let state = 'title', levelIdx = 0, sim = null, world = WORLDS[0];
  let particles = [], popups = [], flash = 0, deathLine = '', deathLineT = 0, clearT = 0, counterBump = 0, levelDeaths = 0, levelTime = 0, menuSel = 0;
  let pv = { sx: 1, sy: 1, vsx: 0, vsy: 0, run: 0, blink: 2, lookX: 0, lookY: 0 }, winAnim = 0, titleT = 0;
  const mouse = { x: -1, y: -1, down: false };

  function startLevel(i) {
    levelIdx = i; sim = new Sim(LEVELS[i]); world = WORLDS[Math.floor(i / 5)];
    particles = []; popups = []; levelDeaths = 0; levelTime = 0; winAnim = 0; state = 'play';
    pv = { sx: 1, sy: 1, vsx: 0, vsy: 0, run: 0, blink: 2, lookX: 0, lookY: 0 };
    A.music(true); window.__ti.sim = sim;
  }
  function onKey(code) {
    if (code === 'KeyM') { save.on = !save.on; A.set({ on: save.on }); persist(); return; }
    if (state === 'title') { if (code === 'Enter' || code === 'Space') { A.play('click'); go(Math.min(save.unlocked, LEVELS.length) - 1); } if (code === 'KeyL') { state = 'levels'; screenT = 0; } return; }
    if (state === 'levels') {
      if (code === 'ArrowRight') menuSel = Math.min(LEVELS.length - 1, menuSel + 1);
      if (code === 'ArrowLeft') menuSel = Math.max(0, menuSel - 1);
      if (code === 'ArrowDown') menuSel = Math.min(LEVELS.length - 1, menuSel + 5);
      if (code === 'ArrowUp') menuSel = Math.max(0, menuSel - 5);
      if ((code === 'Enter' || code === 'Space') && menuSel < save.unlocked) go(menuSel);
      if (code === 'Escape') state = 'title';
      return;
    }
    if (state === 'play') {
      if (code === 'Escape' || code === 'KeyP') state = 'pause';
      if (code === 'KeyR' && !sim.p.dead && !sim.p.won) { sim.deaths++; onDeathFx({ cause: 'restart', x: sim.p.x + 10, y: sim.p.y + 13 }); sim.respawn(); }
      if (code === 'KeyC') { sim.clearBodies(); }
      return;
    }
    if (state === 'pause') { if (code === 'Escape' || code === 'KeyP' || code === 'Enter') state = 'play'; if (code === 'KeyQ') { state = 'title'; A.music(false); } return; }
    if (state === 'clear' && clearT > 0.6 && (code === 'Enter' || code === 'Space')) nextLevel();
    if (state === 'end' && (code === 'Enter' || code === 'Space')) { state = 'title'; screenT = 0; }
  }
  function nextLevel() { if (levelIdx + 1 < LEVELS.length) startLevel(levelIdx + 1); else { state = 'end'; screenT = 0; A.music(false); } }

  // ---------- particles ----------
  function burst(x, y, n, color, sp, life, grav) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = sp * (0.3 + Math.random() * 0.7); particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, life: life * (0.6 + Math.random() * 0.6), t: 0, color, r: 2 + Math.random() * 3, grav: grav == null ? 900 : grav }); }
  }
  function dust(x, y, n, dir) { for (let i = 0; i < n; i++) particles.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 120 + (dir || 0) * 60, vy: -Math.random() * 90, life: 0.35 + Math.random() * 0.2, t: 0, color: 'rgba(255,255,255,.85)', r: 3 + Math.random() * 3, grav: 120, puff: true }); }
  function popup(text, x, y, color, size) { popups.push({ text, x, y, t: 0, color: color || '#fff', size: size || 22 }); }
  function onDeathFx(e) {
    levelDeaths++; save.totalDeaths++; persist();
    burst(e.x, e.y, 26, '#ffd23f', 420, 0.7); burst(e.x, e.y, 10, '#231b55', 300, 0.6);
    flash = 0.12; counterBump = 1;
    const pool = (CAUSE_LINES[e.cause] && Math.random() < 0.6) ? CAUSE_LINES[e.cause] : DEATH_LINES;
    deathLine = e.cause === 'restart' ? 'Restart.' : pool[Math.floor(Math.random() * pool.length)]; deathLineT = 1.4;
    A.play('death');
    if (levelDeaths === 10) sim.says.push({ text: "Take your time. I'm not going anywhere.", t: 2.6, age: 0 });
    if (levelDeaths === 20) sim.says.push({ text: 'Want a hint? Bodies are solid. That is the hint.', t: 3, age: 0 });
    if (levelDeaths === 35) sim.says.push({ text: 'Press C to clear your bodies if they get in the way.', t: 3, age: 0 });
  }
  function handleEvents() {
    for (const e of sim.events) {
      switch (e.type) {
        case 'jump': A.play('jump'); dust(e.x, e.y, 5); pv.vsx -= 3; pv.vsy += 4; break;
        case 'land': A.play('land'); dust(e.x, e.y, Math.min(10, 3 + e.v / 120)); pv.vsx += Math.min(6, e.v / 120); pv.vsy -= Math.min(6, e.v / 120); break;
        case 'bonk': A.play('bonk'); break;
        case 'death': onDeathFx(e); break;
        case 'spike': A.play('spike'); break;
        case 'rumble': A.play('rumble'); break;
        case 'slam': A.play('slam'); break;
        case 'thud': A.play('thud'); break;
        case 'door-run': A.play('door-run'); break;
        case 'win': A.play('win'); burst(e.x, e.y, 30, '#7bf1a8', 380, 0.9); burst(e.x, e.y, 20, '#ffd23f', 300, 0.9); break;
        case 'plate': A.play('plate', e); break;
        case 'gate': A.play('gate'); break;
        case 'crack': A.play('crack'); burst(e.x, e.y, 4, world.tile, 120, 0.4); break;
        case 'pop': A.play('pop'); break;
        case 'plop': A.play('plop'); break;
        case 'saw': A.play('saw'); break;
        case 'fake': A.play('fake'); popup('FAKE!', e.x + 15, e.y - 10, '#ff4d6d', 30); break;
        case 'say': A.play('say'); break;
        case 'clear': A.play('clear'); popup('Bodies cleared', VW / 2, 120, '#fff', 22); break;
      }
    }
    sim.events.length = 0;
  }

  // ---------- drawing helpers ----------
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  const INK = '#1b1233';
  function drawBg(t) {
    K.neonBg(cx, VW, VH, t, world.sky[0], world.sky[1], { glow: world.far });
    // big retro sun
    const sg = cx.createLinearGradient(0, 120, 0, 380); sg.addColorStop(0, '#fff3a8'); sg.addColorStop(1, world.glow);
    cx.save(); cx.globalAlpha = 0.85; cx.fillStyle = sg; cx.beginPath(); cx.arc(VW * 0.72, 250, 120, 0, 7); cx.fill();
    cx.fillStyle = world.sky[1]; for (let i = 0; i < 6; i++) cx.fillRect(VW * 0.72 - 130, 262 + i * 18, 260, 3 + i * 1.6);
    cx.restore();
    K.glow(cx, VW * 0.72, 250, 220, world.glow, 0.25);
    // skyline silhouettes with lit windows
    for (let layer = 0; layer < 2; layer++) {
      cx.fillStyle = layer ? 'rgba(15,5,40,.55)' : 'rgba(15,5,40,.3)';
      for (let i = 0; i < 12; i++) {
        const w = 60 + (i * 37 + layer * 13) % 40, x = (i * 88 + layer * 40) % (VW + 80) - 40, h = 90 + ((i * 71 + layer * 29) % 150) + layer * 40;
        cx.fillRect(x, VH - h, w, h);
        if (layer) { cx.fillStyle = K.alpha(world.far, 0.35); for (let wy = VH - h + 12; wy < VH - 20; wy += 18) for (let wx = x + 8; wx < x + w - 8; wx += 14) if ((wx * 7 + wy * 3) % 5 < 2) cx.fillRect(wx, wy, 6, 8); cx.fillStyle = 'rgba(15,5,40,.55)'; }
      }
    }
  }
  // solid tiles: fill, outline on exposed edges, bright top strip
  function drawTiles(cells, solidAt, ox, oy, alpha) {
    cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
    const tg = cx.createLinearGradient(0, 0, 0, VH); tg.addColorStop(0, K.shade(world.tile, 0.18)); tg.addColorStop(1, K.shade(world.tile, -0.35));
    cx.fillStyle = tg;
    fillCells(cells, ox, oy);
    // subtle brick pattern
    cx.save(); cx.globalAlpha = 0.045; cx.fillStyle = '#ffffff';
    for (const [x, y] of cells) if ((x + y) % 2 === 0) cx.fillRect(x * T + ox + 3, y * T + oy + 3, T - 6, T - 6);
    cx.restore();
    cx.strokeStyle = INK; cx.lineWidth = 3; cx.beginPath();
    for (const [x, y] of cells) {
      const X = x * T + ox, Y = y * T + oy;
      if (!solidAt(x, y - 1)) { cx.moveTo(X, Y); cx.lineTo(X + T, Y); }
      if (!solidAt(x, y + 1)) { cx.moveTo(X, Y + T); cx.lineTo(X + T, Y + T); }
      if (!solidAt(x - 1, y)) { cx.moveTo(X, Y); cx.lineTo(X, Y + T); }
      if (!solidAt(x + 1, y)) { cx.moveTo(X + T, Y); cx.lineTo(X + T, Y + T); }
    }
    cx.stroke();
    for (const [x, y] of cells) if (!solidAt(x, y - 1)) {
      const l = solidAt(x - 1, y) ? 0 : 1.5, r = solidAt(x + 1, y) ? 0 : 1.5, X = x * T + ox + l, Y = y * T + oy + 1.5;
      cx.fillStyle = world.top; cx.fillRect(X, Y, T - l - r + 0.5, 5);
      cx.fillStyle = 'rgba(255,255,255,.55)'; cx.fillRect(X, Y, T - l - r + 0.5, 1.5);
      cx.save(); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = K.alpha(world.top, 0.18); cx.fillRect(X, Y - 6, T - l - r + 0.5, 6); cx.restore();
    }
    cx.restore();
  }
  function fillCells(cells, ox, oy) {
    const rows = {};
    for (const [x, y] of cells) (rows[y] = rows[y] || []).push(x);
    cx.beginPath();
    for (const y in rows) {
      const xs = rows[y].sort((a, b) => a - b); let s0 = xs[0], prev = xs[0];
      for (let i = 1; i <= xs.length; i++) {
        if (i < xs.length && xs[i] === prev + 1) { prev = xs[i]; continue; }
        cx.rect(s0 * T + ox, y * T + oy - 0.5, (prev - s0 + 1) * T, T + 1);
        if (i < xs.length) { s0 = xs[i]; prev = xs[i]; }
      }
    }
    cx.fill();
  }
  function drawSpike(x, y, dir, k) {
    k = k == null ? 1 : k; if (k <= 0) return;
    cx.save(); cx.translate(x, y + (dir === 'up' ? T : 0)); cx.scale(1, k * (dir === 'up' ? 1 : -1));
    const spg = cx.createLinearGradient(0, -T * 0.62, 0, 0); spg.addColorStop(0, '#ffffff'); spg.addColorStop(1, '#a9a2d6');
    cx.fillStyle = spg; cx.strokeStyle = INK; cx.lineWidth = 2.2; cx.lineJoin = 'round';
    cx.beginPath();
    for (let i = 0; i < 2; i++) { const sx = i * 15; cx.moveTo(sx + 1, 0); cx.lineTo(sx + 7.5, -T * 0.62); cx.lineTo(sx + 14, 0); }
    cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
  }
  function drawDoor(d, t) {
    if (d.hidden) return;
    const x = d.x, y = d.y;
    cx.save();
    K.glow(cx, x + T / 2, y + T, 60 + Math.sin(t * 3) * 6, '#7cff6b', 0.45);
    rr(x - 1, y + 1, T + 2, 2 * T - 1, 10); cx.fillStyle = INK; cx.fill();
    const pg = cx.createLinearGradient(0, y, 0, y + 2 * T); pg.addColorStop(0, '#d6fff0'); pg.addColorStop(1, '#17d38c');
    rr(x + 3, y + 5, T - 6, 2 * T - 7, 8); cx.fillStyle = pg; cx.fill();
    // swirling portal
    cx.save(); rr(x + 3, y + 5, T - 6, 2 * T - 7, 8); cx.clip();
    for (let i = 0; i < 4; i++) { cx.strokeStyle = 'rgba(255,255,255,' + (0.5 - i * 0.1) + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x + T / 2, y + T + 4, 6 + i * 7 + (t * 12 % 7), 0, 7); cx.stroke(); }
    cx.restore();
    rr(x + 3, y + 5, T - 6, 2 * T - 7, 8); cx.lineWidth = 3; cx.strokeStyle = INK; cx.stroke();
    rr(x - 7, y - 18, T + 14, 17, 6); cx.fillStyle = '#ff4d8d'; cx.fill(); cx.lineWidth = 2.5; cx.stroke();
    cx.fillStyle = '#fff'; cx.font = '12px "Lilita One", sans-serif'; cx.textAlign = 'center'; cx.fillText('EXIT', x + T / 2, y - 5.5);
    cx.restore();
  }
  function drawPlate(pl) {
    const x = pl.x * T, y = (pl.y + 1) * T, h = pl.pressed ? 3 : 7;
    cx.fillStyle = '#6b6b80'; cx.fillRect(x + 3, y - 3, T - 6, 3);
    rr(x + 6, y - 3 - h, T - 12, h + 1, 3); cx.fillStyle = pl.pressed ? '#17b890' : '#ff4d6d'; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 2; cx.stroke();
  }
  function drawSaw(s) {
    cx.save(); cx.translate(s.x, s.y); cx.rotate(s.rot);
    cx.fillStyle = '#d9dce8'; cx.strokeStyle = INK; cx.lineWidth = 2.5; cx.beginPath();
    const n = 10;
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? s.r * 0.78 : s.r; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    cx.closePath(); cx.fill(); cx.stroke();
    cx.fillStyle = '#8a8ea3'; cx.beginPath(); cx.arc(0, 0, s.r * 0.3, 0, 7); cx.fill(); cx.stroke();
    cx.restore();
  }
  function drawSign(s) {
    cx.save(); cx.fillStyle = '#7a4a2a'; cx.fillRect(s.x + 13, s.y + 6, 4, T - 6);
    cx.font = '13px "Fredoka", sans-serif'; const w = Math.max(60, cx.measureText(s.text).width + 18);
    rr(s.x + 15 - w / 2, s.y - 18, w, 26, 6); cx.fillStyle = '#f7d9a8'; cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 2.5; cx.stroke();
    cx.fillStyle = INK; cx.textAlign = 'center'; cx.fillText(s.text, s.x + 15, s.y - 1); cx.restore();
  }
  // the hero: a jelly bean with big eyes
  function drawHero(x, y, w, h, o) {
    o = o || {};
    const bw = w + 4, bh = h + 2;
    cx.save(); cx.translate(x + w / 2, y + h);
    if (o.rot) cx.rotate(o.rot);
    cx.scale(o.sx || 1, o.sy || 1);
    const dead = o.dead;
    // feet
    if (!dead) {
      const ph = o.run || 0, lift = o.air ? 3 : 0;
      cx.fillStyle = INK;
      cx.beginPath(); cx.ellipse(-5 + Math.sin(ph) * 3, -1.5 - Math.max(0, Math.cos(ph)) * 3 - lift, 4.5, 3, 0, 0, 7); cx.fill();
      cx.beginPath(); cx.ellipse(5 - Math.sin(ph) * 3, -1.5 - Math.max(0, -Math.cos(ph)) * 3 - lift, 4.5, 3, 0, 0, 7); cx.fill();
    }
    if (!dead) K.glow(cx, 0, -bh / 2, 30, '#ffd23f', 0.25);
    K.gloss(cx, -bw / 2, -bh - 2, bw, bh, dead ? '#a79fd0' : '#ffcc2e', { r: 10, shadow: false, lw: 2.6 });
    const lx = o.lookX || 0, ly = o.lookY || 0, eyeY = -bh + 9;
    if (dead) {
      cx.strokeStyle = INK; cx.lineWidth = 2.2;
      for (const ex of [-5, 5]) { cx.beginPath(); cx.moveTo(ex - 3, eyeY - 3); cx.lineTo(ex + 3, eyeY + 3); cx.moveTo(ex + 3, eyeY - 3); cx.lineTo(ex - 3, eyeY + 3); cx.stroke(); }
      cx.fillStyle = '#ff7aa2'; rr(1, eyeY + 6, 5, 6, 2.5); cx.fill();
      if (o.n) { cx.fillStyle = INK; cx.font = '9px "Lilita One", sans-serif'; cx.textAlign = 'center'; cx.fillText('#' + o.n, 0, -4); }
    } else {
      for (const ex of [-5, 5]) {
        cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(ex + lx * 0.6, eyeY, 4.6, o.blink ? 0.8 : 5.6, 0, 0, 7); cx.fill(); cx.lineWidth = 1.6; cx.stroke();
        if (!o.blink) { cx.fillStyle = INK; cx.beginPath(); cx.arc(ex + lx * 1.6, eyeY + ly * 1.4, 2.5, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(ex + lx * 1.6 - 0.9, eyeY + ly * 1.4 - 1, 0.9, 0, 7); cx.fill(); }
      }
      cx.fillStyle = 'rgba(255,110,130,.5)'; cx.beginPath(); cx.arc(-8, eyeY + 7, 2.2, 0, 7); cx.arc(8, eyeY + 7, 2.2, 0, 7); cx.fill();
      cx.strokeStyle = INK; cx.lineWidth = 1.8; cx.beginPath();
      if (o.scared) cx.ellipse(lx, eyeY + 8, 2.5, 3, 0, 0, 7); else cx.arc(lx, eyeY + 6, 3.2, 0.2, Math.PI - 0.2);
      cx.stroke();
    }
    cx.restore();
  }
  function drawPancake(c) {
    cx.save(); cx.translate(c.x + c.w / 2, c.y + c.h);
    cx.beginPath(); cx.ellipse(0, -5, c.w / 2 + 2, 6, 0, 0, 7); cx.fillStyle = '#b9b3d6'; cx.fill(); cx.lineWidth = 2.4; cx.strokeStyle = INK; cx.stroke();
    cx.lineWidth = 1.6; for (const ex of [-6, 6]) { cx.beginPath(); cx.moveTo(ex - 2, -7); cx.lineTo(ex + 2, -3); cx.moveTo(ex + 2, -7); cx.lineTo(ex - 2, -3); cx.stroke(); }
    cx.restore();
  }
  function bubble(text, x, y, alpha) {
    cx.save(); cx.globalAlpha = alpha; cx.font = 'italic 26px "Instrument Serif", Georgia, serif';
    const w = cx.measureText(text).width + 44;
    cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 18; cx.shadowOffsetY = 6;
    rr(x - w / 2, y - 24, w, 46, 23); cx.fillStyle = K.ED.paper; cx.fill(); cx.shadowColor = 'transparent';
    cx.beginPath(); cx.moveTo(x - 10, y + 20); cx.lineTo(x - 20, y + 34); cx.lineTo(x + 4, y + 20); cx.fill();
    cx.fillStyle = K.ED.gold; cx.beginPath(); cx.arc(x - w / 2 + 20, y - 1, 3, 0, 7); cx.fill();
    cx.fillStyle = K.ED.ink; cx.textAlign = 'center'; cx.fillText(text, x + 6, y + 8);
    cx.restore();
  }

  // ---------- level render ----------
  function drawLevel(t) {
    const s = sim;
    const solidStatic = (x, y) => s.cell(x, y) === '#';
    if (!s._under) {
      // empty cells straight below trap floors: drawn as ground until the trap opens, so the pit is a surprise
      s._under = [];
      const below = (x, y, owner) => { for (let yy = y + 1; yy < s.H && s.base[yy][x] === '.' && !s.L.map[yy][x].match(/[a-hA-H1-4~DPS^v]/); yy++) s._under.push({ x, y: yy, owner }); };
      for (const k in s.groupDefs) if (!s.groupDefs[k].hidden) for (const [x, y] of s.groupDefs[k].cells) if (y >= s.H - 5) below(x, y, 'g:' + k);
      s.crumbleDefs.forEach(([x, y], i) => below(x, y, 'c:' + i));
    }
    const intact = (o) => o[0] === 'g' ? (() => { const g = s.groups[o.slice(2)]; return g && g.state === 'solid' && g.ox === 0 && g.oy === 0; })() : s.crumbles[+o.slice(2)].state === 'solid';
    const under = s._under.filter(u => intact(u.owner));
    const underSet = new Set(under.map(u => u.x + ',' + u.y));
    const statics = under.map(u => [u.x, u.y]);
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) if (s.base[y][x] === '#') statics.push([x, y]);
    for (const k in s.groups) { const g = s.groups[k]; if (g.state === 'solid' && g.ox === 0 && g.oy === 0) statics.push(...g.cells); }
    // groups are drawn exactly like the level (that's the troll)
    for (const k in s.groups) {
      const g = s.groups[k]; if (g.state === 'gone' || g.state === 'hidden') continue;
      const set = new Set(g.cells.map(c => c[0] + ',' + c[1]));
      const solidG = (x, y) => set.has(x + ',' + y) || (g.ox === 0 && g.oy === 0 && (solidStatic(x, y) || underSet.has(x + ',' + y)));
      if (g.pop > 0) { cx.save(); const c0 = g.cells[0]; cx.translate(c0[0] * T + T / 2, c0[1] * T + T / 2); cx.scale(1 + g.pop * 0.3, 1 + g.pop * 0.3); cx.translate(-(c0[0] * T + T / 2), -(c0[1] * T + T / 2)); }
      drawTiles(g.cells, solidG, g.ox, g.oy);
      if (g.pop > 0) cx.restore();
    }
    const isSolidForEdges = (x, y) => solidStatic(x, y) || underSet.has(x + ',' + y) || s.crumbles.some(c => c.state === 'solid' && c.x === x && c.y === y) || Object.values(s.groups).some(g => g.ox === 0 && g.oy === 0 && (g.state === 'solid') && g.cells.some(c => c[0] === x && c[1] === y));
    drawTiles(statics, isSolidForEdges, 0, 0);
    // crumbling tiles look normal, with a faint crack (the only hint you get)
    for (const c of s.crumbles) {
      if (c.state === 'gone') continue;
      const shake = c.t > 0 ? (Math.random() - 0.5) * 3 : 0;
      drawTiles([[c.x, c.y]], (x, y) => s.crumbles.some(o => o.state !== 'gone' && o.x === x && o.y === y && o.oy === c.oy) || (c.oy === 0 && (solidStatic(x, y) || underSet.has(x + ',' + y))), shake, c.oy);
      cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(c.x * T + 9 + shake, c.y * T + 9 + c.oy); cx.lineTo(c.x * T + 15 + shake, c.y * T + 18 + c.oy); cx.lineTo(c.x * T + 22 + shake, c.y * T + 14 + c.oy); cx.stroke();
    }
    // static spikes
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) { const c = s.base[y][x]; if (c === '^') drawSpike(x * T, y * T, 'up'); else if (c === 'v') drawSpike(x * T, y * T, 'down'); }
    for (const k in s.spikes) { const sp = s.spikes[k]; if (!sp.shown) continue; for (const [x, y] of sp.cells) drawSpike(x * T, y * T, sp.dir, sp.anim); }
    for (const pl of s.plates) drawPlate(pl);
    for (const sg of s.signDefs) drawSign(sg);
    for (const d of s.doors) drawDoor(d, t);
    for (const sw of s.saws) drawSaw(sw);
    // bodies
    for (const c of s.corpses) {
      if (c.flat) drawPancake(c);
      else drawHero(c.x, c.y, c.w, c.h, { dead: true, n: c.n, rot: ((c.n * 37) % 7 - 3) * 0.02 });
    }
  }
  function drawPlayer(dt) {
    const p = sim.p;
    if (p.dead) return;
    // squash-and-stretch spring
    pv.vsx += (1 - pv.sx) * 180 * dt; pv.vsy += (1 - pv.sy) * 180 * dt; pv.vsx *= Math.pow(0.0008, dt); pv.vsy *= Math.pow(0.0008, dt);
    pv.sx += pv.vsx * dt; pv.sy += pv.vsy * dt;
    const airStretch = p.ground ? 0 : Math.max(-0.12, Math.min(0.12, -p.vy / 5000));
    pv.run += Math.abs(p.vx) * dt * 0.06;
    pv.lookX += ((p.vx / 255) * 2 + (p.vx === 0 ? p.face * 0.6 : 0) - pv.lookX) * Math.min(1, dt * 10);
    pv.lookY += (Math.max(-1, Math.min(1, p.vy / 600)) - pv.lookY) * Math.min(1, dt * 10);
    pv.blink -= dt; if (pv.blink < -0.12) pv.blink = 1.5 + Math.random() * 3;
    let sx = pv.sx * (1 - airStretch), sy = pv.sy * (1 + airStretch);
    if (p.won) { winAnim = Math.min(1, winAnim + dt * 2.5); sx *= 1 - winAnim; sy *= 1 - winAnim; }
    const near = sim.saws.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 110);
    drawHero(p.x, p.y, p.w, p.h, { sx, sy, run: p.ground && Math.abs(p.vx) > 20 ? pv.run : 0, air: !p.ground, lookX: pv.lookX, lookY: pv.lookY, blink: pv.blink < 0, scared: near || p.vy > 500, rot: p.ground ? 0 : p.vx / 255 * 0.08 });
  }
  function drawParticles(dt) {
    for (const q of particles) { q.t += dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    particles = particles.filter(q => q.t < q.life);
    for (const q of particles) {
      const k = 1 - q.t / q.life; cx.globalAlpha = q.puff ? k * 0.8 : 1; cx.fillStyle = q.color;
      cx.beginPath(); cx.arc(q.x, q.y, q.puff ? q.r * (1.6 - k * 0.6) : q.r * (0.5 + k * 0.5), 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    for (const u of popups) u.t += dt;
    popups = popups.filter(u => u.t < 1.2);
    for (const u of popups) { cx.save(); cx.globalAlpha = Math.min(1, (1.2 - u.t) * 3); cx.font = u.size + 'px "Lilita One", sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 5; cx.strokeStyle = INK; cx.strokeText(u.text, u.x, u.y - u.t * 40); cx.fillStyle = u.color; cx.fillText(u.text, u.x, u.y - u.t * 40); cx.restore(); }
  }
  function txt(s, x, y, size, color, align, stroke) {
    K.text(cx, s, x, y, size, color || '#fff', { align: align || 'center', shine: size >= 28, shadow: stroke !== false, lw: stroke === false ? 0 : undefined });
  }

  function drawHUD(dt) {
    counterBump = Math.max(0, counterBump - dt * 3);
    const L = LEVELS[levelIdx], E = K.ED;
    K.chip(cx, 18, 16, (L.hard ? 'no mercy · ' : '') + 'level ' + String(levelIdx + 1).padStart(2, '0'), L.name);
    // death counter (the star of the show)
    const s = 1 + counterBump * 0.35;
    cx.save(); cx.translate(VW - 18, 16); cx.scale(s, s); cx.translate(-(VW - 18), -16);
    K.chip(cx, VW - 18, 16, 'deaths', String(levelDeaths), { align: 'right', color: counterBump > 0 ? '#c2412d' : E.ink, vs: 34 });
    cx.restore();
    const tm = levelTime;
    K.caps(cx, Math.floor(tm / 60) + ':' + String(Math.floor(tm % 60)).padStart(2, '0') + '  ·  bodies ' + sim.corpses.length, VW - 22, 94, 9, 'rgba(255,255,255,.85)', 'right');
    const say = sim.says[sim.says.length - 1];
    if (say) bubble(say.text, VW / 2, 92, Math.min(1, say.age * 6, (say.t - say.age) * 4));
    if (deathLineT > 0) { deathLineT -= dt; const k = Math.min(1, deathLineT * 3); cx.save(); cx.globalAlpha = k; cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = 18; K.serif(cx, deathLine, VW / 2, VH / 2 - 30, 72, E.paper, { align: 'center', upper: false, italic: true, rise: Math.min(1, (1.4 - deathLineT) * 4) }); cx.restore(); }
    if (levelIdx === 0 && levelDeaths === 0 && sim.attemptT < 6) { cx.save(); cx.globalAlpha = Math.min(1, (6 - sim.attemptT)); K.caps(cx, document.body.classList.contains('touch') ? 'use the buttons to move and jump' : 'arrows / wasd move · space jump · r restart · c clear bodies', VW / 2, VH - 22, 10, 'rgba(255,255,255,.9)', 'center'); cx.restore(); }
  }
  function drawSkull(x, y) {
    cx.save(); cx.translate(x, y);
    cx.fillStyle = '#fff'; cx.strokeStyle = INK; cx.lineWidth = 2.5;
    cx.beginPath(); cx.arc(0, -2, 13, Math.PI * 0.9, Math.PI * 2.1); cx.lineTo(8, 10); cx.lineTo(-8, 10); cx.closePath(); cx.fill(); cx.stroke();
    cx.fillStyle = INK; cx.beginPath(); cx.arc(-5, -1, 3.6, 0, 7); cx.arc(5, -1, 3.6, 0, 7); cx.fill();
    cx.restore();
  }
  const ui = new K.EdUI({ ctx: cx, toView: (e) => toView(e) }); K.grain();
  let screenT = 0, pauseT = 0; const wipe = new K.Wipe();
  function demoScene() {
    const keepS = sim, keepW = world, keepP = pv;
    if (!window.__tiDemo) { const d = new Sim(LEVELS[9]); d.corpses = [[13.2, 12.6], [16.4, 12.6], [19.6, 12.6]].map(([x, y], i) => ({ x: x * T, y: y * T, w: 20, h: 26, isCorpse: true, n: i + 3, vx: 0, vy: 0 })); d.p.x = 8 * T; window.__tiDemo = d; }
    sim = window.__tiDemo; world = WORLDS[1];
    drawBg(t); drawLevel(t); drawHero(sim.p.x, sim.p.y, 20, 26, { lookX: 1, run: t * 10, sx: 1, sy: 1 });
    sim = keepS; world = keepW; pv = keepP;
  }
  function drawTitle(tt) {
    const totalBest = Object.values(save.best).reduce((a, b) => a + b, 0);
    K.edTitle(cx, {
      t: screenT, VW, VH, ui, kicker: 'Honk Arcade · Rage platformer · 20 levels', words: ['Trust', 'Issues'],
      blurb: 'Every death leaves a body, and bodies are solid. The floor lies, the door runs and your corpses are the solution.',
      scene: demoScene, caption: ['Up next', LEVELS[Math.min(save.unlocked, LEVELS.length) - 1].name],
      primary: { id: 'play', label: save.unlocked > 1 ? 'Continue' : 'Play' },
      secondary: [{ id: 'levels', label: 'All levels' }, { id: 'sound', label: save.on ? 'Sound on' : 'Sound off' }, { id: 'music', label: save.music ? 'Music on' : 'Music off' }],
      stats: [[String(save.totalDeaths || 0), 'deaths ever'], [Math.max(0, save.unlocked - 1) + '/20', 'cleared'], [save.unlocked > 15 ? 'Open' : 'Locked', 'no mercy']]
    });
  }
  function drawLevels(tt) {
    K.paperBg(cx, VW, VH, tt);
    K.caps(cx, 'Trust Issues · pick a level', 64, 62, 10, K.ED.ink2);
    K.serif(cx, 'Choose your', 60, 130, 70, K.ED.ink, { rise: K.ramp(screenT, 0, 0.8) });
    cx.save(); cx.font = '70px "Instrument Serif", Georgia, serif'; const cw = cx.measureText('CHOOSE YOUR').width; cx.restore(); K.serif(cx, 'suffering', 60 + cw + 18, 130, 70, K.ED.gold, { rise: K.ramp(screenT, 0.1, 0.8), italic: true, upper: false });
    for (let w = 0; w < 4; w++) {
      const y = 168 + w * 84;
      K.caps(cx, WORLDS[w].name, 64, y + 40, 10, WORLDS[w].hard ? '#b5452f' : K.ED.mute);
      for (let i = 0; i < 5; i++) {
        const n = w * 5 + i, x = 250 + i * 132, open = n < save.unlocked, a = K.ramp(screenT, 0.1 + n * 0.02, 0.5);
        cx.save(); cx.globalAlpha = a * (open ? 1 : 0.4);
        const hv = ui._hover('lvl' + n, x, y, 120, 70);
        rr(x, y + (1 - a) * 16, 120, 70, 12); cx.fillStyle = hv > 0.5 && open ? K.ED.ink : 'rgba(255,255,255,.35)'; cx.fill();
        cx.strokeStyle = WORLDS[w].hard ? '#b5452f' : K.ED.line; cx.lineWidth = 1; cx.stroke();
        const fg = hv > 0.5 && open ? K.ED.paper : K.ED.ink;
        K.serif(cx, String(n + 1).padStart(2, '0'), x + 12, y + 48, 40, fg, { upper: false });
        K.caps(cx, open ? (save.best[n] != null ? '☠ ' + save.best[n] : 'new') : 'locked', x + 108, y + 22, 9, WORLDS[w].hard ? '#b5452f' : K.ED.gold, 'right');
        cx.restore();
        if (open) ui.btns.push({ id: 'lvl' + n, x, y, w: 120, h: 70 });
      }
    }
    ui.link('back', '← Back', 64, VH - 24, 11);
  }
  function drawClear(dt, tt) {
    clearT += dt;
    let roast = ROASTS[0][1]; for (const [n, r] of ROASTS) if (levelDeaths >= n) roast = r;
    const L = LEVELS[levelIdx];
    const b = K.edCard(cx, VW, VH, clearT, { kicker: (L.hard ? 'No mercy · ' : '') + 'Level ' + (levelIdx + 1) + ' · ' + L.name, title: 'Level', title2: 'clear', w: 560, h: 430 });
    cx.save(); cx.globalAlpha = K.ramp(clearT, 0.3, 0.5); K.serif(cx, roast, b.x + 36, b.y + 232, 30, K.ED.ink2, { upper: false, italic: true }); cx.restore();
    K.edStats(cx, b.x + 36, b.y + 318, b.w - 72, [[levelDeaths, levelDeaths === 1 ? 'death' : 'deaths'], [levelTime.toFixed(1) + 's', 'time'], [save.best[levelIdx] != null ? save.best[levelIdx] : '-', 'best']], clearT);
    if (clearT > 0.5) { ui.pill('next', levelIdx + 1 < LEVELS.length ? 'Next level' : 'Finish', b.x + 36, b.y + b.h - 74); ui.pill('menu', 'Menu', b.x + 250, b.y + b.h - 74, { kind: 'outline', size: 11 }); }
  }
  function drawEnd(tt) {
    K.paperBg(cx, VW, VH, tt);
    const total = Object.values(save.best).reduce((a, b) => a + b, 0);
    K.goldSun(cx, 720, 250, 170, tt);
    K.caps(cx, 'Trust Issues · all 20 levels', 64, 90, 10, K.ED.ink2);
    K.serif(cx, 'You', 60, 200, 110, K.ED.ink, { rise: K.ramp(screenT, 0, 0.8) });
    K.serif(cx, 'escaped', 60, 300, 110, K.ED.gold, { rise: K.ramp(screenT, 0.1, 0.8) });
    K.edStats(cx, 64, 420, 420, [[total, 'best-run deaths'], [save.totalDeaths || 0, 'bodies ever'], ['20/20', 'levels']], screenT);
    for (let i = 0; i < Math.min(24, save.totalDeaths || 0); i++) drawHero(600 + (i % 8) * 34, 330 + Math.floor(i / 8) * 30, 20, 26, { dead: true, n: i + 1, rot: Math.sin(i) * 0.1 });
    ui.pill('share', 'Share', 64, 470); ui.pill('menu', 'Menu', 240, 470, { kind: 'outline', size: 11 });
  }
  function drawPause() {
    pauseT += 1 / 60;
    const b = K.edCard(cx, VW, VH, pauseT, { kicker: 'Paused', title: 'Catch your', title2: 'breath', w: 480, h: 320 });
    ui.pill('resume', 'Resume', b.x + 36, b.y + 230);
    ui.link('sound', save.on ? 'Sound on' : 'Sound off', b.x + 230, b.y + 262, 10);
    ui.link('music', save.music ? 'Music on' : 'Music off', b.x + 330, b.y + 262, 10);
    ui.link('quit', 'Quit', b.x + 430, b.y + 262, 10);
  }
  function share() {
    const total = Object.values(save.best).reduce((a, b) => a + b, 0);
    const text = `I escaped all 20 levels of Trust Issues with ${total} deaths. The floor lies. Can you do better? ${location.origin}/games/trust-issues/`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => popup('Copied!', VW / 2, 380, '#fff', 26));
  }
  // pointer for menus
  function toView(e) { return { x: (e.clientX - offX) / scale, y: (e.clientY - offY) / scale }; }
  cv.addEventListener('pointermove', (e) => { const v = toView(e); mouse.x = v.x; mouse.y = v.y; ui.mouse.x = v.x; ui.mouse.y = v.y; });
  cv.addEventListener('pointerdown', (e) => {
    A.unlock(); const v = toView(e); mouse.x = v.x; mouse.y = v.y; ui.mouse.x = v.x; ui.mouse.y = v.y;
    const b = ui.hit(v);
    if (!b) { if (state === 'play' && document.body.classList.contains('touch') && v.y < 80 && v.x > VW - 200) state = 'pause'; return; }
    A.play('click');
    if (b.id === 'play') go(Math.min(save.unlocked, LEVELS.length) - 1);
    else if (b.id === 'levels') { state = 'levels'; screenT = 0; }
    else if (b.id === 'sound') { save.on = !save.on; A.set({ on: save.on }); persist(); }
    else if (b.id === 'music') { save.music = !save.music; A.set({ music: save.music }); persist(); }
    else if (b.id === 'back') { state = 'title'; screenT = 0; }
    else if (b.id === 'menu') wipe.go('Trust Issues', () => { state = 'title'; screenT = 0; A.music(false); });
    else if (b.id.startsWith('lvl')) go(+b.id.slice(3));
    else if (b.id === 'next') { if (!wipe.active) wipe.go(levelIdx + 1 < LEVELS.length ? LEVELS[levelIdx + 1].name : 'The end', nextLevel); }
    else if (b.id === 'resume') state = 'play';
    else if (b.id === 'quit') { state = 'title'; A.music(false); }
    else if (b.id === 'share') share();
  });
  document.getElementById('t-pause').addEventListener('pointerdown', (e) => { e.preventDefault(); if (state === 'play') state = 'pause'; else if (state === 'pause') state = 'play'; });
  document.getElementById('t-restart').addEventListener('pointerdown', (e) => { e.preventDefault(); onKey('KeyR'); });

  function go(n) { if (wipe.active) return; wipe.go(LEVELS[n].name, () => startLevel(n)); }
  // ---------- loop ----------
  let last = performance.now(), acc = 0, t = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; screenT += dt; ui.frame();
    document.body.classList.toggle('playing', state === 'play'); K.menuMode(state !== 'play');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = '#1b1233'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    cx.save(); cx.beginPath(); cx.rect(0, 0, VW, VH); cx.clip();
    if (state === 'title') drawTitle(t);
    else if (state === 'levels') drawLevels(t);
    else if (state === 'end') drawEnd(t);
    else {
      if (state === 'play') {
        acc += dt; const inp = readInput();
        let n = 0;
        while (acc >= Sim.DT && n < 12) { sim.step(inp); inp.jumpPressed = false; acc -= Sim.DT; n++; handleEvents(); if (sim.p.won) break; }
        if (!sim.p.dead && !sim.p.won) levelTime += dt;
        if (sim.p.won && state === 'play') {
          if (winAnim >= 1) {
            state = 'clear'; clearT = 0;
            if (save.best[levelIdx] == null || levelDeaths < save.best[levelIdx]) save.best[levelIdx] = levelDeaths;
            save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, levelIdx + 2)); persist();
          }
        }
      }
      const sh = sim.shake;
      cx.save(); if (sh > 0) cx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      drawBg(t); drawLevel(t); drawPlayer(state === 'play' ? dt : 0); drawParticles(dt);
      cx.restore();
      if (flash > 0) { flash -= dt; cx.fillStyle = 'rgba(255,255,255,' + Math.max(0, flash * 5) + ')'; cx.fillRect(0, 0, VW, VH); }
      drawHUD(dt);
      if (state === 'pause') drawPause(); else pauseT = 0;
      if (state === 'clear') drawClear(dt, t);
    }
    wipe.draw(cx, VW, VH, dt);
    cx.restore();
  }
  window.__ti = { startLevel, get state() { return state; }, set state(v) { state = v; }, sim: null, save };
  const q = location.search.match(/[?&]level=(\d+)/);
  document.fonts && document.fonts.ready.then(() => { document.getElementById('loading').remove(); if (q) startLevel(+q[1] - 1); });
  setTimeout(() => { const l = document.getElementById('loading'); if (l) l.remove(); }, 2500);
  requestAnimationFrame(frame);
})();
