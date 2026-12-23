// Honk Royale: bumper-car battle royale on a shrinking roundabout. Last car honking wins.
(function () {
  const VW = 960, VH = 540, CX = VW / 2, CY = VH / 2 + 14;
  const S = K.setup(document.getElementById('c'), VW, VH), c = S.ctx;
  const save = K.SAVE('honk_royale_v1', { crowns: 0, games: 0, kos: 0, best: 8, on: true, music: true, color: 0, diff: 1, brutalCrowns: 0 });
  const A = new K.Synth(save);
  const BOT = /[?&]bot/.test(location.search);
  const COLORS = ['#ff4d8d', '#3df5ff', '#ffd23f', '#7cff6b', '#b56bff', '#ff8a3d', '#4d7bff', '#ff5a5a'];
  const NAMES = ['YOU', 'Pinky', 'Turbo', 'Mochi', 'Bolt', 'Nana', 'Zap', 'Gogo'];
  const SONG = { bpm: 128, bass: [40, 40, 47, 40, 43, 43, 50, 43, 38, 38, 45, 38, 42, 42, 49, 47], lead: [64, -1, 67, -1, 71, -1, 67, 69, -1, 69, 72, -1, 71, -1, 67, -1, 64, -1, 67, -1, 71, -1, 74, 72, -1, 71, 69, -1, 67, -1, -1, -1] };
  const parts = new K.Particles(), pops = new K.Pops(), ui = new K.EdUI(S), wipe = new K.Wipe(); K.grain();
  const DIFFS = [{ name: 'Chill', agg: 0.65, honk: 0.035, shrink: 2.4, pref: 0.95 }, { name: 'Normal', agg: 1, honk: 0.08, shrink: 3.2, pref: 0.75 }, { name: 'Brutal', agg: 1.4, honk: 0.16, shrink: 4.6, pref: 0.5 }];
  const D = () => DIFFS[save.diff == null ? 1 : save.diff];
  let screenT = 0, pauseT = 0;
  const pad = new K.TouchPad([{ id: 'honk', label: 'HONK', color: '#ff4d8d' }]);
  const keys = new K.Keys((code) => onKey(code));

  let state = 'title', cars = [], player, R0 = 255, R = R0, time = 0, shake = 0, slow = 0, feed = [], skids = [], items = [], itemT = 4, countdown = 0, resultT = 0, place = 8, banner = null, t = 0;

  function makeCar(i, x, y, heading) {
    return { i, name: NAMES[i], color: i === 0 ? COLORS[save.color % COLORS.length] : COLORS[(i + (i <= save.color % 8 ? 0 : 0)) % 8], x, y, vx: 0, vy: 0, h: heading, r: 17, mass: 1, alive: true, fall: 0, honkCD: 1 + Math.random(), honkFx: 0, lastHit: null, lastHitT: 0, boost: 0, big: 0, mega: false, kos: 0, wob: 0, squash: 0, ai: { agg: 0.5 + Math.random() * 0.5, target: null, retarget: 0, wander: Math.random() * 6 }, steer: 0, thr: 0, outOrder: 0 };
  }
  function newGame() {
    cars = []; R = R0; time = 0; feed = []; skids = []; items = []; itemT = 4; parts.list = []; pops.list = []; place = 8; banner = null;
    // bot colours avoid the player's colour
    const pc = save.color % 8, others = COLORS.filter((_, k) => k !== pc);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 - Math.PI / 2, d = 170;
      const car = makeCar(i, CX + Math.cos(a) * d, CY + Math.sin(a) * d * 0.95, a + Math.PI);
      car.color = i === 0 ? COLORS[pc] : others[(i - 1) % others.length];
      cars.push(car);
    }
    player = cars[0]; state = 'count'; countdown = 3.6; A.music(SONG);
  }

  // ---------- input ----------
  function onKey(code) {
    A.unlock();
    if (code === 'KeyM') { save.on = !save.on; A.apply(); save.persist(); }
    if (state === 'title' && (code === 'Enter' || code === 'Space')) start();
    else if (state === 'result' && resultT > 0.8 && (code === 'Enter' || code === 'Space')) start();
    else if (state === 'play' && (code === 'Escape' || code === 'KeyP')) state = 'pause';
    else if (state === 'pause' && (code === 'Escape' || code === 'KeyP' || code === 'Enter')) state = 'play';
  }
  function playerInput() {
    if (BOT) return botInput(player);
    const k = keys.down, st = pad.stick;
    const inp = { thr: (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0), steer: (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), honk: !!(k.Space || k.KeyH || pad.btn.honk) };
    if (st.active && Math.hypot(st.x, st.y) > 0.2) { // touch: drive toward the stick direction
      const want = Math.atan2(st.y, st.x), d = angDiff(want, player.h);
      inp.steer = K.clamp(d * 2.5, -1, 1); inp.thr = Math.min(1, Math.hypot(st.x, st.y)) * (Math.abs(d) > 2.4 ? 0.3 : 1);
    }
    return inp;
  }
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  // ---------- AI ----------
  function botInput(car) {
    const ai = car.ai, alive = cars.filter(o => o.alive && !o.fall && o !== car);
    ai.retarget -= 1 / 60;
    if (!ai.target || !ai.target.alive || ai.target.fall || ai.retarget <= 0) {
      ai.retarget = 1.5 + Math.random() * 2;
      // prefer close cars, slightly prefer the player (more fun)
      let best = null, bs = 1e9;
      for (const o of alive) { const d = Math.hypot(o.x - car.x, o.y - car.y) * (o === player ? D().pref : 1) + Math.random() * 60; if (d < bs) { bs = d; best = o; } }
      ai.target = best;
    }
    let tx = CX, ty = CY;
    const dc = Math.hypot(car.x - CX, car.y - CY);
    if (ai.target) {
      const o = ai.target, lead = 0.35;
      tx = o.x + o.vx * lead; ty = o.y + o.vy * lead;
      // line up so the target gets pushed outward: aim slightly toward the centre-side of the target
      const ox = o.x - CX, oy = o.y - CY, od = Math.hypot(ox, oy) || 1;
      tx -= ox / od * 18; ty -= oy / od * 18;
    }
    // edge fear
    if (dc > R - 55) { const k = (dc - (R - 55)) / 40; tx = K.lerp(tx, CX, K.clamp(k, 0, 1)); ty = K.lerp(ty, CY, K.clamp(k, 0, 1)); }
    const want = Math.atan2(ty - car.y, tx - car.x), d = angDiff(want, car.h);
    const inp = { steer: K.clamp(d * 3, -1, 1), thr: Math.abs(d) > 2.2 ? -0.4 : Math.min(1.15, (0.6 + 0.4 * ai.agg) * (car === player ? 1 : D().agg)), honk: false };
    const near = alive.find(o => Math.hypot(o.x - car.x, o.y - car.y) < 70);
    if (near && car.honkCD <= 0 && Math.random() < (car === player ? 0.08 : D().honk) * ai.agg) inp.honk = true;
    return inp;
  }

  // ---------- simulation ----------
  function honk(car) {
    if (car.honkCD > 0) return;
    const rad = car.mega ? 170 : 95, power = car.mega ? 720 : 430;
    car.honkCD = 2.6; car.honkFx = 1; car.squash = 1;
    if (car.mega) { car.mega = false; shake = Math.max(shake, 12); }
    for (const o of cars) {
      if (o === car || !o.alive || o.fall) continue;
      const dx = o.x - car.x, dy = o.y - car.y, d = Math.hypot(dx, dy);
      if (d < rad && d > 0) { const f = power * (1 - d / rad * 0.6) / o.mass; o.vx += dx / d * f; o.vy += dy / d * f; o.lastHit = car; o.lastHitT = 2.5; o.wob = 1; }
    }
    parts.burst(car.x, car.y, 1, { shape: 'ring', size: rad / 6, life: 0.4, speed: 0, gravity: 0, color: car.color });
    parts.burst(car.x + Math.cos(car.h) * 20, car.y + Math.sin(car.h) * 20, 10, { speed: 260, life: 0.4, size: 4, gravity: 0, color: ['#fff', car.color], glow: true });
    pops.add('HONK!', car.x, car.y - 30, car === player ? '#ffd23f' : '#fff', car === player ? 30 : 22);
    A.tone('square', car === player ? 370 : 300 + car.i * 20, A.ctx ? A.t : 0, 0.22, car === player ? 0.18 : 0.06);
    if (A.ctx) A.tone('square', car === player ? 466 : 380, A.t, 0.22, car === player ? 0.14 : 0.05);
  }
  function step(dt) {
    time += dt;
    // arena shrinks after a short grace period
    const target = Math.max(95, R0 - Math.max(0, time - 8) * D().shrink);
    R += (target - R) * Math.min(1, dt * 2);
    itemT -= dt;
    if (itemT <= 0 && items.length < 3) {
      itemT = 5 + Math.random() * 4;
      const a = Math.random() * Math.PI * 2, d = Math.random() * (R - 50);
      items.push({ x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, kind: K.pick(['boost', 'big', 'mega']), t: 0 });
    }
    for (const it of items) it.t += dt;
    items = items.filter(it => Math.hypot(it.x - CX, it.y - CY) < R - 10);

    for (const car of cars) {
      if (!car.alive) continue;
      if (car.fall > 0) { car.fall += dt; car.x += car.vx * dt * 0.5; car.y += car.vy * dt * 0.5; car.h += dt * 8; if (car.fall > 1.1) car.alive = false; continue; }
      const inp = car === player ? playerInput() : botInput(car);
      car.honkCD -= dt; car.honkFx = Math.max(0, car.honkFx - dt * 2.5); car.squash = Math.max(0, car.squash - dt * 4); car.wob = Math.max(0, car.wob - dt * 2);
      car.boost = Math.max(0, car.boost - dt); car.big = Math.max(0, car.big - dt); car.lastHitT -= dt;
      car.r = car.big > 0 ? 24 : 17; car.mass = car.big > 0 ? 2.2 : 1;
      if (inp.honk) honk(car);
      const sp = Math.hypot(car.vx, car.vy);
      const turn = 3.4 * (0.35 + Math.min(1, sp / 120) * 0.65) * (inp.thr < 0 ? -1 : 1);
      car.h += inp.steer * turn * dt; car.steer = inp.steer; car.thr = inp.thr;
      const acc = (inp.thr > 0 ? 520 : 380) * inp.thr * (car.boost > 0 ? 1.7 : 1);
      car.vx += Math.cos(car.h) * acc * dt; car.vy += Math.sin(car.h) * acc * dt;
      // grip: kill sideways velocity gradually (lets cars slide after hits)
      const fx = Math.cos(car.h), fy = Math.sin(car.h), fwd = car.vx * fx + car.vy * fy, side = -car.vx * fy + car.vy * fx;
      const side2 = side * Math.max(0, 1 - dt * 4.5), fwd2 = fwd * Math.max(0, 1 - dt * 1.1);
      car.vx = fx * fwd2 - fy * side2; car.vy = fy * fwd2 + fx * side2;
      const maxS = car.boost > 0 ? 330 : 230, s2 = Math.hypot(car.vx, car.vy); if (s2 > maxS * 1.6) { car.vx *= maxS * 1.6 / s2; car.vy *= maxS * 1.6 / s2; }
      car.x += car.vx * dt; car.y += car.vy * dt;
      if (Math.abs(side) > 90 && Math.random() < 0.6) skids.push({ x: car.x - fx * 10, y: car.y - fy * 10, a: 1 });
      if (car.boost > 0 && Math.random() < 0.7) parts.burst(car.x - fx * 18, car.y - fy * 18, 1, { speed: 60, life: 0.35, size: 6, gravity: 0, color: ['#3df5ff', '#fff'], glow: true, shape: 'puff' });
      // items
      for (const it of items) if (!it.taken && Math.hypot(it.x - car.x, it.y - car.y) < car.r + 14) {
        it.taken = true;
        if (it.kind === 'boost') car.boost = 3; else if (it.kind === 'big') car.big = 6; else car.mega = true;
        if (car === player) { pops.add(it.kind === 'boost' ? 'TURBO!' : it.kind === 'big' ? 'CHONK!' : 'MEGA HONK READY', car.x, car.y - 34, '#7cff6b', 26); A.tone('triangle', 660, A.t || 0, 0.12, 0.2, 1320); }
        parts.burst(it.x, it.y, 14, { speed: 220, life: 0.5, size: 4, gravity: 0, color: ['#fff', '#7cff6b', '#ffd23f'], shape: 'star' });
      }
      // fell off?
      if (Math.hypot(car.x - CX, car.y - CY) > R + car.r * 0.3) knockOut(car);
    }
    items = items.filter(it => !it.taken);
    // collisions
    const live = cars.filter(o => o.alive && !o.fall);
    for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
      const p = live[a], q = live[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), min = p.r + q.r;
      if (d >= min || d === 0) continue;
      const nx = dx / d, ny = dy / d, over = min - d, tm = p.mass + q.mass;
      p.x -= nx * over * q.mass / tm; p.y -= ny * over * q.mass / tm; q.x += nx * over * p.mass / tm; q.y += ny * over * p.mass / tm;
      const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      if (rv > 0) continue;
      const j = -(1 + 1.15) * rv / (1 / p.mass + 1 / q.mass);
      p.vx -= j * nx / p.mass; p.vy -= j * ny / p.mass; q.vx += j * nx / q.mass; q.vy += j * ny / q.mass;
      // the faster car gets the credit
      const ps = p.vx * nx + p.vy * ny, qs = -(q.vx * nx + q.vy * ny);
      if (ps > qs) { q.lastHit = p; q.lastHitT = 2.5; } else { p.lastHit = q; p.lastHitT = 2.5; }
      const impact = Math.abs(rv);
      p.wob = q.wob = Math.min(1, impact / 250); p.squash = q.squash = Math.min(1, impact / 300);
      if (impact > 60) {
        const mx = p.x + nx * p.r, my = p.y + ny * p.r;
        parts.burst(mx, my, Math.min(16, 4 + impact / 25), { speed: 200 + impact, life: 0.35, size: 3, gravity: 0, color: ['#fff', '#ffd23f', '#ff8a3d'], glow: true });
        if (p === player || q === player) { shake = Math.max(shake, Math.min(12, impact / 30)); }
        if (A.ctx) { A.hiss(A.t, 0.12, Math.min(0.5, impact / 600), 'lowpass', 1400, 300); A.tone('sine', 140, A.t, 0.12, Math.min(0.5, impact / 500), 60); }
        if (impact > 260 && (p === player || q === player)) pops.add(K.pick(['BONK!', 'WHAM!', 'POW!', 'BOOP!']), mx, my - 10, '#fff', 28);
      }
    }
    for (const s of skids) s.a -= dt * 0.25;
    skids = skids.filter(s => s.a > 0); if (skids.length > 600) skids.splice(0, skids.length - 600);
    // end of round?
    const left = cars.filter(o => o.alive && !o.fall);
    if (!player.alive && state === 'play' && player.fall === 0) {}
    if (left.length <= 1 && state === 'play') {
      const w = left[0];
      if (w) { w.crown = true; banner = { text: w === player ? 'WINNER!' : w.name + ' WINS', t: 0 }; parts.confetti(w.x, w.y, 80); if (w === player) { place = 1; save.crowns++; if (save.diff === 2) save.brutalCrowns++; } }
      endRound();
    }
  }
  function knockOut(car) {
    car.fall = 0.0001; const order = cars.filter(o => !o.alive || o.fall).length;
    const by = car.lastHitT > 0 && car.lastHit && car.lastHit !== car ? car.lastHit : null;
    if (by) by.kos++;
    feed.unshift({ text: by ? `${by.name} bonked ${car.name}` : `${car.name} fell off`, t: 0, mine: car === player || by === player });
    feed = feed.slice(0, 5);
    parts.burst(car.x, car.y, 20, { speed: 260, life: 0.6, size: 5, gravity: 0, color: [car.color, '#fff'], shape: 'star' });
    if (A.ctx) { A.tone('square', 600, A.t, 0.5, 0.12, 80); A.hiss(A.t, 0.4, 0.25, 'bandpass', 2000, 200); }
    if (by === player) { pops.add('KO!', car.x, car.y - 30, '#ff4d8d', 40); save.kos++; slow = 0.35; shake = 8; }
    if (car === player) {
      place = cars.filter(o => o.alive && !o.fall).length + 1; slow = 0.8; shake = 14;
      banner = { text: 'BONKED! #' + place, t: 0 };
      setTimeout(() => { if (state === 'play') endRound(); }, 1400);
    }
  }
  function endRound() {
    if (state !== 'play') return;
    state = 'result'; resultT = 0; save.games++; save.best = Math.min(save.best, place); save.persist();
    if (A.ctx) [72, 76, 79, 84].forEach((m, i) => A.tone('square', 440 * Math.pow(2, (m - 69) / 12), A.t + i * 0.1, 0.25, place === 1 ? 0.14 : 0.05));
  }

  // ---------- drawing ----------
  function drawArena() {
    // void
    K.neonBg(c, VW, VH, t, '#2a0f5e', '#0b1a4a', { glow: '#ff4dd8' });
    // floating city lights far below
    c.save(); c.globalAlpha = 0.35;
    for (let i = 0; i < 30; i++) { const x = (i * 137) % VW, y = (i * 71) % VH; K.glow(c, x, y, 18, i % 2 ? '#ff4d8d' : '#3df5ff', 0.4); }
    c.restore();
    // platform side (3D thickness)
    const ry = 0.92;
    c.save(); c.translate(CX, CY); c.scale(1, ry);
    c.fillStyle = '#1b1240'; c.beginPath(); c.arc(0, 26, R, 0, 7); c.fill();
    const sg = c.createLinearGradient(0, -R, 0, R + 26); sg.addColorStop(0, '#5b4b8a'); sg.addColorStop(1, '#2a1f55');
    c.fillStyle = sg; c.beginPath(); c.arc(0, 14, R, 0, 7); c.fill();
    // neon rim lights
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2 + t * 0.3; const x = Math.cos(a) * R, y = Math.sin(a) * R + 18; if (y > 0) { c.fillStyle = i % 2 ? '#ff4d8d' : '#3df5ff'; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); } }
    // top surface
    const g = c.createRadialGradient(0, -R * 0.3, 20, 0, 0, R); g.addColorStop(0, '#5c5a78'); g.addColorStop(1, '#3a3856');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    c.lineWidth = 6; c.strokeStyle = K.INK; c.stroke();
    // edge stripes (danger)
    c.save(); c.beginPath(); c.arc(0, 0, R - 3, 0, 7); c.arc(0, 0, R - 15, 0, 7, true); c.clip();
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; c.fillStyle = i % 2 ? '#ffd23f' : '#160d2e'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, a + Math.PI * 2 / 48); c.fill(); }
    c.restore();
    // lane rings + arrows
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.setLineDash([16, 14]);
    c.beginPath(); c.arc(0, 0, Math.max(30, R * 0.62), 0, 7); c.stroke(); c.setLineDash([]);
    // centre logo
    c.fillStyle = 'rgba(255,77,141,.25)'; c.beginPath(); c.arc(0, 0, Math.min(60, R * 0.3), 0, 7); c.fill();
    c.restore();
    // skids
    c.fillStyle = '#1a1830';
    for (const s of skids) { c.globalAlpha = s.a * 0.5; c.beginPath(); c.arc(s.x, s.y, 4, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    // shrink warning
    if (time > 6) { c.save(); c.translate(CX, CY); c.scale(1, ry); c.strokeStyle = `rgba(255,77,77,${0.4 + 0.4 * Math.sin(t * 8)})`; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R - 1, 0, 7); c.stroke(); c.restore(); }
  }
  function drawItem(it) {
    const bob = Math.sin(t * 4 + it.x) * 4, s = Math.min(1, it.t * 4);
    const col = it.kind === 'boost' ? '#3df5ff' : it.kind === 'big' ? '#7cff6b' : '#ff4d8d';
    K.glow(c, it.x, it.y + bob, 34, col, 0.6);
    c.save(); c.translate(it.x, it.y + bob); c.scale(s, s); c.rotate(Math.sin(t * 2) * 0.2);
    K.glossCircle(c, 0, 0, 14, col, { shadow: false });
    K.text(c, it.kind === 'boost' ? '⚡' : it.kind === 'big' ? '+' : '!', 0, 7, 18, '#fff', { shine: false, lw: 4, shadow: false });
    c.restore();
  }
  function drawCar(car) {
    let sc = 1, alpha = 1;
    if (car.fall > 0) { sc = Math.max(0.05, 1 - car.fall); alpha = sc; }
    const big = car.r / 17;
    c.save(); c.globalAlpha = alpha; c.translate(car.x, car.y); c.scale(sc * big, sc * big);
    // shadow
    c.fillStyle = 'rgba(10,5,30,.35)'; c.beginPath(); c.ellipse(0, 9, 24, 13, 0, 0, 7); c.fill();
    if (car.honkFx > 0) { c.strokeStyle = K.alpha(car.color, car.honkFx); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 20 + (1 - car.honkFx) * (car.mega ? 150 : 75), 0, 7); c.stroke(); }
    c.rotate(car.h);
    const sq = 1 + car.squash * 0.18 * Math.sin(t * 40);
    c.scale(sq, 2 - sq);
    // rubber bumper ring
    K.rr(c, -24, -17, 48, 34, 16); c.fillStyle = '#1f1a3a'; c.fill(); c.lineWidth = 3; c.strokeStyle = K.INK; c.stroke();
    // glossy body
    const g = c.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, K.shade(car.color, 0.35)); g.addColorStop(1, K.shade(car.color, -0.3));
    K.rr(c, -20, -14, 40, 28, 12); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; K.rr(c, -14, -11, 22, 6, 3); c.fill();
    // front lights
    c.fillStyle = '#fff6b0'; c.beginPath(); c.arc(18, -8, 3, 0, 7); c.arc(18, 8, 3, 0, 7); c.fill();
    // pole + spark
    c.fillStyle = '#c9c4e8'; c.fillRect(-16, -2, 6, 4);
    c.rotate(-car.h);
    // driver head (always upright)
    const wob = Math.sin(t * 30) * car.wob * 4;
    c.translate(wob, -4);
    K.glossCircle(c, 0, 0, 11, car.i === 0 ? '#ffd23f' : '#ffcf9e', { shadow: false, lw: 2.6 });
    const lx = Math.cos(car.h), ly = Math.sin(car.h);
    const scared = car.fall > 0 || Math.hypot(car.x - CX, car.y - CY) > R - 30;
    K.eyes(c, 0, -1, 9, { lx, ly, wide: scared, angry: !scared && car.thr > 0.5, blink: (t * 0.7 + car.i) % 3.5 < 0.08, x: car.fall > 0.5 });
    if (car.crown) { c.fillStyle = '#ffd23f'; c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, -10); c.lineTo(-9, -20); c.lineTo(-4, -14); c.lineTo(0, -22); c.lineTo(4, -14); c.lineTo(9, -20); c.lineTo(9, -10); c.closePath(); c.fill(); c.stroke(); }
    c.restore();
    // name tag
    if (car.fall === 0 && car.alive) {
      c.save(); c.font = '600 12px "Fredoka", sans-serif'; c.textAlign = 'center';
      const w = c.measureText(car.name).width + 12;
      K.rr(c, car.x - w / 2, car.y - car.r - 30, w, 16, 8); c.fillStyle = car === player ? '#ffd23f' : 'rgba(22,13,46,.75)'; c.fill();
      c.fillStyle = car === player ? K.INK : '#fff'; c.fillText(car.name, car.x, car.y - car.r - 18); c.restore();
      if (car === player && car.mega) K.text(c, 'MEGA!', car.x, car.y + car.r + 22, 14, '#ff4d8d', { shine: false, lw: 4, shadow: false });
    }
  }
  function drawHUD(dt) {
    const alive = cars.filter(o => o.alive && !o.fall).length;
    K.chip(c, 18, 16, 'cars left', alive + ' / 8');
    const cd = K.clamp(1 - player.honkCD / 2.6, 0, 1);
    const w = K.chip(c, 18, 80, cd >= 1 ? 'honk ready · space' : 'honk charging', cd >= 1 ? 'Ready' : Math.round(cd * 100) + '%', { color: cd >= 1 ? K.ED.gold : K.ED.ink });
    c.fillStyle = 'rgba(30,22,17,.15)'; c.fillRect(34, 128, w - 32, 3); c.fillStyle = K.ED.gold; c.fillRect(34, 128, (w - 32) * cd, 3);
    K.chip(c, VW / 2, 16, D().name + ' mode', Math.floor(time) + 's', { align: 'center' });
    feed.forEach((f, i) => { f.t += dt; const a = Math.min(1, (5 - f.t)); if (a <= 0) return; c.save(); c.globalAlpha = a; c.font = '500 11px "Geist Mono", monospace'; if ('letterSpacing' in c) c.letterSpacing = '1.4px'; const tw = c.measureText(f.text.toUpperCase()).width + 28; K.rr(c, VW - 16 - tw, 16 + i * 32, tw, 26, 13); c.fillStyle = f.mine ? K.ED.gold : 'rgba(239,232,220,.92)'; c.fill(); K.caps(c, f.text, VW - 30, 33 + i * 32, 11, K.ED.ink, 'right'); c.restore(); });
    feed = feed.filter(f => f.t < 5);
  }
  function drawBanner(dt) {
    if (!banner) return; banner.t += dt;
    c.save(); c.shadowColor = 'rgba(20,10,5,.5)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
    K.serif(c, banner.text, VW / 2, 200, 96, banner.text.startsWith('WIN') ? K.ED.gold2 : K.ED.paper, { align: 'center', rise: Math.min(1, banner.t * 1.6) });
    c.restore();
  }
  function drawScene(cc) { drawArena(); for (const it of items) drawItem(it); for (const car of cars.filter(o => o.alive)) drawCar(car); }
  function drawTitle() {
    K.edTitle(c, {
      t: screenT, VW, VH, ui, kicker: 'Honk Arcade · Battle · 8 cars', words: ['Honk', 'Royale'],
      blurb: 'Eight bumper cars on a floating roundabout that keeps shrinking. Ram, honk, and be the last car on the platform.', blurbLines: 2,
      scene: drawScene, caption: ['Now playing', D().name + ' mode'],
      primary: { id: 'play', label: 'Play' },
      secondary: [{ id: 'diff', label: 'Mode: ' + D().name }, { id: 'color', label: 'Car colour' }, { id: 'sound', label: save.on ? 'Sound on' : 'Sound off' }],
      stats: [[String(save.crowns), 'crowns'], [String(save.kos), 'knockouts'], ['#' + save.best, 'best place']],
      note: K.isTouch() ? 'stick to drive · honk button to blast' : 'wasd drive · space honk · push them off the edge'
    });
  }
  function drawResult(dt) {
    resultT += dt;
    const b = K.edCard(c, VW, VH, resultT, { kicker: 'Round over · ' + D().name + ' mode', title: place === 1 ? 'Victory' : 'You placed', title2: place === 1 ? 'Royale' : '#' + place, w: 560, h: 420 });
    K.edStats(c, b.x + 36, b.y + 300, b.w - 72, [[player.kos, 'knockouts'], [Math.floor(time) + 's', 'survived'], [save.crowns, 'crowns']], resultT);
    if (resultT > 0.5) { ui.pill('again', 'Play again', b.x + 36, b.y + b.h - 78); ui.pill('share', 'Share', b.x + 250, b.y + b.h - 78, { kind: 'outline', size: 11 }); ui.pill('menu', 'Menu', b.x + 370, b.y + b.h - 78, { kind: 'outline', size: 11 }); }
  }
  ui.bind(document.getElementById('c'), (id) => {
    A.unlock();
    if (!id) { if (state === 'title') return; return; }
    if (A.ctx) A.tone('square', 700, A.t, 0.05, 0.1);
    if (id === 'play' || id === 'again') start();
    else if (id === 'diff') { save.diff = ((save.diff == null ? 1 : save.diff) + 1) % 3; save.persist(); }
    else if (id === 'menu') wipe.go('Honk Royale', () => { titleCars(); });
    else if (id === 'color') { save.color = (save.color + 1) % 8; save.persist(); titleCars(); }
    else if (id === 'sound') { save.on = !save.on; A.apply(); save.persist(); }
    else if (id === 'share') { const text = `I placed #${place} in Honk Royale with ${player.kos} KOs. Last car honking wins: ${location.origin}/games/honk-royale/`; if (navigator.share) navigator.share({ text }).catch(() => {}); else if (navigator.clipboard) { navigator.clipboard.writeText(text); pops.add('Copied!', VW / 2, VH / 2 + 60, '#fff', 26); } }
    else if (id === 'resume') state = 'play';
  });
  function titleCars() { newGame(); state = 'title'; screenT = 0; A.music(null); }
  function start() { if (wipe.active) return; wipe.go('Round ' + (save.games + 1), () => newGame()); }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; screenT += dt;
    tick(dt); draw(dt);
  }
  function tick(dt) {
    if (slow > 0) { slow -= dt; dt *= 0.3; }
    if (state === 'count') { countdown -= dt; if (countdown <= 0) { state = 'play'; if (A.ctx) A.tone('square', 880, A.t, 0.3, 0.15); } else if (Math.floor(countdown + dt) !== Math.floor(countdown) && A.ctx) A.tone('square', 440, A.t, 0.15, 0.12); }
    if (state === 'play' || state === 'result') { const n = Math.ceil(dt / (1 / 120)); for (let i = 0; i < n; i++) step(dt / n); }
    if (state === 'title') { for (const car of cars) { car.h += dt * 0.8; car.x = CX + Math.cos(car.h - Math.PI / 2) * 170 * 0 + (car.x - CX); } }
    parts.update(dt); pops.update(dt); shake = Math.max(0, shake - dt * 30);
    pad.show(state === 'play' || state === 'count'); K.menuMode(state === 'title' || state === 'result' || state === 'pause');
    keys.endFrame();
  }
  function draw(dt) {
    S.begin(); ui.frame();
    if (state === 'title') { drawTitle(); wipe.draw(c, VW, VH, dt); S.end(); return; }
    c.save(); if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawArena(); for (const it of items) drawItem(it);
    const order = cars.filter(o => o.alive).sort((a, b) => (b.fall > 0) - (a.fall > 0) || a.y - b.y);
    for (const car of order) drawCar(car);
    parts.draw(c); pops.draw(c);
    c.restore();
    K.vignette(c, VW, VH, 0.35);
    drawHUD(dt); drawBanner(dt);
    if (state === 'count') { const n = Math.ceil(countdown - 0.6), f = countdown % 1; c.save(); c.shadowColor = 'rgba(20,10,5,.5)'; c.shadowBlur = 24; c.shadowOffsetY = 8; K.serif(c, n > 0 ? String(n) : 'Honk!', VW / 2, VH / 2 + 50, n > 0 ? 180 : 140, n > 0 ? K.ED.paper : K.ED.gold2, { align: 'center', rise: Math.min(1, (1 - f) * 2.5) }); c.restore(); }
    if (state === 'pause') { pauseT += dt; const b = K.edCard(c, VW, VH, pauseT, { kicker: 'Paused', title: 'Take a', title2: 'breath', w: 460, h: 300 }); ui.pill('resume', 'Resume', b.x + 36, b.y + 216); ui.pill('sound', save.on ? 'Sound on' : 'Sound off', b.x + 230, b.y + 216, { kind: 'outline', size: 11 }); } else pauseT = 0;
    if (state === 'result') drawResult(dt);
    wipe.draw(c, VW, VH, dt);
    S.end();
  }
  window.__hr = { get state() { return state; }, newGame, sim(sec) { for (let i = 0; i < sec * 60; i++) { tick(1 / 60); if (state === 'result') break; } }, get player() { return player; }, get cars() { return cars; }, get place() { return place; } };
  titleCars();
  if (BOT) newGame();
  document.fonts && document.fonts.ready.then(() => { const l = document.getElementById('loading'); if (l) l.remove(); });
  setTimeout(() => { const l = document.getElementById('loading'); if (l) l.remove(); }, 2000);
  requestAnimationFrame(frame);
})();
