// Sneeze Sumo: push your rival out of the ring... by sneezing. 1P vs CPU or 2P on one keyboard.
(function () {
  const VW = 960, VH = 540, FLOOR = 392, RING_L = 170, RING_R = 790;
  const S = K.setup(document.getElementById('c'), VW, VH), c = S.ctx;
  const save = K.SAVE('sneeze_sumo_v1', { wins: 0, played: 0, diff: 1, on: true, music: true, nightmareWins: 0 });
  const A = new K.Synth(save);
  const BOT = /[?&]bot/.test(location.search);
  const SONG = { bpm: 116, bass: [45, 45, 52, 45, 48, 48, 55, 48, 43, 43, 50, 43, 44, 44, 52, 50], lead: [69, -1, 72, 74, 76, -1, 74, 72, 69, -1, -1, 67, 69, -1, -1, -1, 72, -1, 74, 76, 79, -1, 76, 74, 72, -1, 69, -1, 67, -1, -1, -1], leadType: 'triangle' };
  const parts = new K.Particles(), pops = new K.Pops(), ui = new K.EdUI(S);
  const pad = new K.TouchPad([{ id: 'sneeze', label: 'ACHOO', color: '#ff4d8d' }, { id: 'hop', label: 'HOP', color: '#4d7bff', col: 1 }]);
  const keys = new K.Keys((code) => onKey(code));
  const DIFF = [{ name: 'Easy', react: 0.55, aim: 0.5, hop: 0.25, shrink: 0 }, { name: 'Normal', react: 0.32, aim: 0.75, hop: 0.55, shrink: 0 }, { name: 'Hard', react: 0.18, aim: 0.95, hop: 0.85, shrink: 6 }, { name: 'Nightmare', react: 0.09, aim: 1, hop: 0.97, shrink: 11 }];
  let ringL = RING_L, ringR = RING_R, screenT = 0, pauseT = 0; const wipe = new K.Wipe(); K.grain();

  let state = 'title', mode = '1p', P = [], score = [0, 0], round = 1, banner = null, slow = 0, shake = 0, zoom = 1, t = 0, roundT = 0, pollen = [], pollenT = 4, endT = 0, winner = -1, petals = [];
  for (let i = 0; i < 40; i++) petals.push({ x: Math.random() * VW, y: Math.random() * VH, s: 3 + Math.random() * 4, v: 20 + Math.random() * 30, ph: Math.random() * 6 });

  function wrestler(i) {
    return { i, x: i === 0 ? 330 : 630, y: FLOOR, vx: 0, vy: 0, dir: i === 0 ? 1 : -1, r: 46, charge: 0, charging: false, mega: false, sneezeFx: 0, recoil: 0, sq: 0, vsq: 0, out: false, outT: 0, rot: 0, hopCD: 0, color: i === 0 ? '#ff4d8d' : '#3d8bff', belt: i === 0 ? '#ffd23f' : '#ffd23f', name: i === 0 ? (mode === '2p' ? 'P1' : 'YOU') : (mode === '2p' ? 'P2' : 'CPU'), ai: { want: 0.6, wait: 0, hopT: 0 }, blink: 2, lastSneezeHit: 0 };
  }
  function startMatch(m) { mode = m; score = [0, 0]; round = 1; startRound(); A.music(SONG); }
  function startRound() {
    P = [wrestler(0), wrestler(1)]; pollen = []; ringL = RING_L; ringR = RING_R; pollenT = 3 + Math.random() * 3; roundT = 0; winner = -1;
    state = 'intro'; banner = { text: 'Round ' + round, sub: 'hakkeyoi!', t: 0 };
  }

  // ---------- input ----------
  function onKey(code) {
    A.unlock();
    if (code === 'KeyM') { save.on = !save.on; A.apply(); save.persist(); }
    if (state === 'title') { if (code === 'Enter' || code === 'Space') go('1p'); if (code === 'Digit2') go('2p'); }
    else if (state === 'match' && endT > 1 && (code === 'Enter' || code === 'Space')) go(mode);
    else if (state === 'fight' && (code === 'Escape' || code === 'KeyP')) state = 'pause';
    else if (state === 'pause' && (code === 'Escape' || code === 'KeyP' || code === 'Enter')) state = 'fight';
  }
  function humanInput(i) {
    const k = keys.down;
    if (i === 0) {
      const st = pad.stick;
      if (mode === '1p') return { l: k.KeyA || k.ArrowLeft || st.x < -0.3, r: k.KeyD || k.ArrowRight || st.x > 0.3, hop: k.KeyW || k.ArrowUp || pad.btn.hop, sneeze: k.KeyS || k.ArrowDown || k.Space || pad.btn.sneeze };
      return { l: k.KeyA, r: k.KeyD, hop: k.KeyW, sneeze: k.KeyS };
    }
    return { l: k.ArrowLeft, r: k.ArrowRight, hop: k.ArrowUp, sneeze: k.ArrowDown || k.Enter };
  }
  function aiInput(me, foe, dt) {
    const D = DIFF[BOT && me.i === 0 ? 1 : save.diff], ai = me.ai, inp = { l: false, r: false, hop: false, sneeze: false };
    const dx = foe.x - me.x, dist = Math.abs(dx), range = 140 + 200 * Math.max(me.charge, 0.4);
    // dodge an incoming sneeze by hopping
    if (foe.charging && foe.charge > 0.35 && dist < 360) { ai.hopT += dt; if (ai.hopT > D.react && Math.random() < D.hop * 0.06 && me.y >= FLOOR) inp.hop = true; } else ai.hopT = 0;
    // stay away from the edge
    const edgeL = me.x - ringL, edgeR = ringR - me.x;
    if (edgeL < 90) inp.r = true; else if (edgeR < 90) inp.l = true;
    else if (dist > range * 0.85) { if (dx > 0) inp.r = true; else inp.l = true; }
    // grab nearby pollen
    const pl = pollen.find(p => p.y > FLOOR - 160 && Math.abs(p.x - me.x) < 200);
    if (pl && !me.mega) { inp.l = pl.x < me.x - 10; inp.r = pl.x > me.x + 10; }
    // charge and release
    if (me.charging) { inp.sneeze = me.charge < ai.want && !(dist < 120 && me.charge > 0.3); }
    else if (dist < range && Math.sign(dx) === me.dir && ai.wait <= 0) { inp.sneeze = true; ai.want = 0.3 + Math.random() * 0.7 * D.aim; ai.wait = 0.4 + Math.random() * 0.8 / D.aim; }
    ai.wait -= dt;
    return inp;
  }

  // ---------- simulation ----------
  function sneeze(me, foe) {
    const ch = Math.max(0.15, me.charge) * (me.mega ? 1.7 : 1), dir = me.dir;
    me.charging = false; me.charge = 0; me.sneezeFx = 1; me.recoil = 1; me.vsq = -12; me.mega = false;
    me.vx -= dir * (90 + 230 * ch);
    const range = 140 + 230 * ch, dx = foe.x - me.x, dy = Math.abs(foe.y - me.y);
    const hit = Math.sign(dx) === dir && Math.abs(dx) < range && dy < 120 && !foe.out;
    if (hit) {
      const fall = 1 - Math.abs(dx) / range * 0.5, air = foe.y < FLOOR - 5 ? 1.35 : 1;
      foe.vx += dir * (220 + 820 * ch) * fall * air; foe.vy -= 120 * ch; foe.vsq = 10; foe.lastSneezeHit = 1;
      pops.add(ch > 1.1 ? 'MEGA ACHOO!' : ch > 0.7 ? 'ACHOOOO!' : 'achoo!', foe.x, foe.y - 120, ch > 1.1 ? '#ff4d8d' : '#fff', ch > 0.7 ? 34 : 24);
    } else pops.add('achoo...', me.x + dir * 60, me.y - 120, 'rgba(255,255,255,.8)', 20);
    shake = Math.max(shake, 4 + ch * 10); zoom = 1 + ch * 0.06;
    // the spray
    const mx = me.x + dir * 40, my = me.y - 70;
    parts.burst(mx, my, Math.round(20 + ch * 40), { angle: dir > 0 ? 0 : Math.PI, spread: 0.7, speed: 500 + ch * 500, life: 0.6, size: 6, gravity: 250, drag: 2.5, color: ['#d8ffb0', '#b6f0ff', '#ffffff', '#fffaa0'], shape: 'puff' });
    parts.burst(mx, my, 10, { angle: dir > 0 ? 0 : Math.PI, spread: 0.4, speed: 700, life: 0.4, size: 3, gravity: 0, color: '#fff', glow: true });
    if (A.ctx) { A.hiss(A.t, 0.08, 0.25, 'bandpass', 1500); A.hiss(A.t + 0.08, 0.35 + ch * 0.2, 0.6, 'bandpass', 3200, 700); A.tone('sawtooth', 380, A.t + 0.07, 0.25, 0.12, 160); }
  }
  function step(dt) {
    roundT += dt;
    const sh = mode === '1p' ? DIFF[save.diff].shrink : 0;
    if (sh && roundT > 12 && state === 'fight') { ringL = Math.min(330, ringL + sh * dt); ringR = Math.max(630, ringR - sh * dt); }
    pollenT -= dt;
    if (pollenT <= 0) { pollenT = 6 + Math.random() * 5; pollen.push({ x: RING_L + 80 + Math.random() * (RING_R - RING_L - 160), y: -20, vy: 40, ph: Math.random() * 6 }); }
    for (const p of pollen) { p.y += p.vy * dt; p.x += Math.sin(t * 2 + p.ph) * 30 * dt; if (p.y > FLOOR - 40) p.y = FLOOR - 40; }
    const [a, b] = P;
    for (const me of P) {
      const foe = me === a ? b : a;
      me.blink -= dt; if (me.blink < -0.12) me.blink = 1.5 + Math.random() * 3;
      me.sneezeFx = Math.max(0, me.sneezeFx - dt * 2); me.recoil = Math.max(0, me.recoil - dt * 3); me.lastSneezeHit = Math.max(0, me.lastSneezeHit - dt);
      // springy squash
      me.vsq += (-me.sq * 260 - me.vsq * 14) * dt; me.sq += me.vsq * dt;
      if (me.out) { me.outT += dt; me.vy += 1500 * dt; me.x += me.vx * dt; me.y += me.vy * dt; me.rot += me.vx * dt * 0.02; continue; }
      const inp = state !== 'fight' ? {} : (mode === '2p' || me.i === 0) && !(BOT && me.i === 0) ? humanInput(me.i) : aiInput(me, foe, dt);
      if (state === 'fight') {
        // face the opponent unless sneezing
        if (!me.charging && me.recoil <= 0) me.dir = foe.x > me.x ? 1 : -1;
        const spd = me.charging ? 70 : 170, accel = me.y >= FLOOR ? 1100 : 500;
        const want = ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * spd;
        me.vx += K.clamp(want - me.vx, -accel * dt, accel * dt) * (Math.abs(me.vx) > spd + 20 ? 0.15 : 1);
        if (inp.hop && me.y >= FLOOR && me.hopCD <= 0) { me.vy = -560; me.vsq = 9; me.hopCD = 0.35; if (A.ctx) A.tone('square', 300, A.t, 0.12, 0.1, 600); parts.burst(me.x, FLOOR, 8, { speed: 120, life: 0.4, size: 7, gravity: -40, color: 'rgba(255,255,255,.8)', shape: 'puff' }); }
        me.hopCD -= dt;
        if (inp.sneeze) {
          if (!me.charging) { me.charging = true; me.charge = 0; }
          me.charge = Math.min(1.25, me.charge + dt * 0.75);
          if (Math.random() < dt * 6) parts.burst(me.x + me.dir * 30, me.y - 80, 1, { speed: 40, life: 0.5, size: 3, gravity: -60, color: '#b6f0ff' });
          if (me.charge >= 1.25) sneeze(me, foe); // can't hold it forever
        } else if (me.charging) sneeze(me, foe);
      }
      // physics
      me.vy += 1500 * dt; me.x += me.vx * dt; me.y += me.vy * dt;
      if (me.y >= FLOOR) { if (me.vy > 300) { me.vsq = -me.vy / 60; if (A.ctx) A.tone('sine', 90, A.t, 0.15, 0.5, 45); shake = Math.max(shake, 3); } me.y = FLOOR; me.vy = 0; me.vx *= Math.pow(0.02, dt); }
      // ring out
      if ((me.x < ringL - 10 || me.x > ringR + 10) && state === 'fight') ringOut(me);
    }
    // body bump (sumo shove)
    if (!a.out && !b.out) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy * 0.8), min = a.r + b.r;
      if (d < min && d > 0) {
        const nx = dx / d, over = min - d;
        a.x -= nx * over / 2; b.x += nx * over / 2;
        const rv = (b.vx - a.vx) * nx;
        if (rv < 0) { a.vx += rv * nx * 0.9; b.vx -= rv * nx * 0.9; if (Math.abs(rv) > 120) { a.vsq = b.vsq = 6; if (A.ctx) A.tone('sine', 120, A.t, 0.12, 0.4, 60); parts.burst((a.x + b.x) / 2, a.y - 50, 6, { speed: 160, life: 0.3, size: 4, gravity: 0, color: '#fff' }); } }
      }
    }
    // pollen pickup
    for (const p of pollen) for (const me of P) if (!p.taken && !me.out && Math.abs(p.x - me.x) < 55 && Math.abs(p.y - (me.y - 60)) < 80) {
      p.taken = true; me.mega = true; pops.add('POLLEN! MEGA SNEEZE', me.x, me.y - 140, '#ffd23f', 24);
      parts.burst(p.x, p.y, 20, { speed: 200, life: 0.6, size: 5, gravity: 100, color: ['#ffd23f', '#fff38a', '#ffb0d9'], shape: 'star' });
      if (A.ctx) A.tone('triangle', 520, A.t, 0.2, 0.2, 1040);
    }
    pollen = pollen.filter(p => !p.taken);
  }
  function ringOut(me) {
    me.out = true; me.vy = -480; me.vx = Math.sign(me.x - VW / 2) * 320;
    const w = P[1 - me.i]; winner = w.i; score[w.i]++;
    slow = 1.0; shake = 14; zoom = 1.12;
    pops.add('OUT!', me.x, me.y - 150, '#ff4d8d', 56);
    parts.confetti(w.x, w.y - 100, 50);
    if (A.ctx) { A.tone('square', 700, A.t, 0.6, 0.12, 120); A.hiss(A.t, 0.5, 0.3, 'bandpass', 1200, 200); }
    state = 'roundEnd'; endT = 0;
    banner = { text: (mode === '1p' ? (w.i === 0 ? 'Your round' : 'CPU round') : (w.i === 0 ? 'P1' : 'P2') + ' round'), t: 0 };
  }

  // ---------- drawing ----------
  function drawArena() {
    // night arena
    K.neonBg(c, VW, VH, t, '#3a1460', '#120a33', { glow: '#ff7ad9' });
    // hanging lanterns
    for (let i = 0; i < 7; i++) {
      const x = 80 + i * 135, y = 60 + Math.sin(t * 1.5 + i) * 4;
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - 18); c.stroke();
      K.glow(c, x, y, 60, i % 2 ? '#ff4d8d' : '#ffb31a', 0.35);
      K.gloss(c, x - 16, y - 18, 32, 40, i % 2 ? '#ff4d8d' : '#ff9a1a', { r: 14, shadow: false, lw: 3 });
    }
    // crowd silhouettes bobbing
    for (let row = 0; row < 2; row++) for (let i = 0; i < 22; i++) {
      const x = i * 46 + (row ? 23 : 0), y = 300 + row * 40 + Math.abs(Math.sin(t * (3 + (i % 3)) + i)) * -6 * (state === 'roundEnd' ? 3 : 1);
      c.fillStyle = row ? '#2a1450' : '#1f0f3d'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); c.fillRect(x - 20, y + 10, 40, 60);
      if ((i + row) % 5 === 0) { c.fillStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(x - 5, y - 2, 2, 0, 7); c.arc(x + 5, y - 2, 2, 0, 7); c.fill(); }
    }
    // petals (pollen season)
    c.fillStyle = 'rgba(255,190,225,.7)';
    for (const p of petals) { p.y += p.v * 0.016; p.x += Math.sin(t + p.ph) * 0.5; if (p.y > VH) { p.y = -10; p.x = Math.random() * VW; } c.save(); c.translate(p.x, p.y); c.rotate(t + p.ph); c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 7); c.fill(); c.restore(); }
    // dohyo platform
    const g = c.createLinearGradient(0, FLOOR, 0, VH); g.addColorStop(0, '#e9c98f'); g.addColorStop(1, '#b4864e');
    c.fillStyle = '#7a4e2c'; c.beginPath(); c.moveTo(RING_L - 70, FLOOR + 14); c.lineTo(RING_R + 70, FLOOR + 14); c.lineTo(RING_R + 120, VH); c.lineTo(RING_L - 120, VH); c.fill();
    K.rr(c, RING_L - 60, FLOOR - 6, RING_R - RING_L + 120, 40, 16); c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = K.INK; c.stroke();
    // straw rope edge
    c.fillStyle = '#f6e3a8'; c.fillRect(RING_L - 10, FLOOR - 4, 12, 10); c.fillRect(RING_R - 2, FLOOR - 4, 12, 10);
    c.strokeStyle = '#8a6b2a'; c.lineWidth = 3; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(RING_L, FLOOR + 2); c.lineTo(RING_R, FLOOR + 2); c.stroke(); c.setLineDash([]);
    // danger glow at edges
    K.glow(c, RING_L, FLOOR, 60, '#ff3355', 0.25 + 0.1 * Math.sin(t * 6)); K.glow(c, RING_R, FLOOR, 60, '#ff3355', 0.25 + 0.1 * Math.cos(t * 6));
    // shrinking ring ropes (hard modes)
    if (ringL > RING_L + 1) { for (const x of [ringL, ringR]) { K.glow(c, x, FLOOR, 50, '#ff3355', 0.4); c.fillStyle = '#ff3355'; c.fillRect(x - 3, FLOOR - 30, 6, 36); } c.fillStyle = 'rgba(30,10,20,.35)'; c.fillRect(RING_L - 60, FLOOR - 6, ringL - RING_L + 60, 40); c.fillRect(ringR, FLOOR - 6, RING_R - ringR + 60, 40); }
    // tachiai lines
    c.fillStyle = '#fff'; c.fillRect(VW / 2 - 60, FLOOR + 6, 6, 18); c.fillRect(VW / 2 + 54, FLOOR + 6, 6, 18);
  }
  function drawWrestler(w) {
    const charge = w.charging ? w.charge : 0;
    const puff = 1 + charge * 0.14, snap = w.sneezeFx;
    const sx = (1 + w.sq * 0.012) * puff, sy = (1 - w.sq * 0.012) * (1 + charge * 0.06);
    c.save(); c.translate(w.x, w.y);
    // ground shadow
    if (!w.out) { const k = 1 - Math.min(1, (FLOOR - w.y) / 200); c.fillStyle = 'rgba(20,8,40,.35)'; c.beginPath(); c.ellipse(0, 4, 50 * k + 10, 10 * k + 3, 0, 0, 7); c.fill(); }
    c.rotate(w.rot + (snap > 0.6 ? w.dir * 0.25 * (snap - 0.6) * 2.5 : -w.dir * charge * 0.18));
    c.scale(sx * (w.dir), sy); // face right in local space
    const shake = charge > 0.8 ? (Math.random() - 0.5) * 4 * charge : 0;
    c.translate(shake, 0);
    // legs
    const step = Math.sin(t * 12 + w.i) * Math.min(1, Math.abs(w.vx) / 120) * 6;
    K.gloss(c, -34, -30 + step, 28, 32, '#f4c08e', { r: 12, shadow: false, lw: 3.5 });
    K.gloss(c, 6, -30 - step, 28, 32, '#f4c08e', { r: 12, shadow: false, lw: 3.5 });
    // big body
    const skin = w.lastSneezeHit > 0 ? '#ffd7c2' : '#f7c99a';
    c.save(); c.translate(0, -78);
    const bg = c.createRadialGradient(-14, -20, 8, 0, 0, 62); bg.addColorStop(0, '#ffe7cf'); bg.addColorStop(0.6, skin); bg.addColorStop(1, '#d9915e');
    c.fillStyle = bg; c.beginPath(); c.ellipse(0, 0, 54, 50, 0, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = K.INK; c.stroke();
    // belly line
    c.strokeStyle = 'rgba(150,80,40,.4)'; c.lineWidth = 3; c.beginPath(); c.arc(8, 12, 24, 0.3, Math.PI - 0.6); c.stroke();
    // mawashi belt
    c.save(); c.beginPath(); c.ellipse(0, 0, 54, 50, 0, 0, 7); c.clip();
    const mg = c.createLinearGradient(0, 22, 0, 52); mg.addColorStop(0, K.shade(w.color, 0.3)); mg.addColorStop(1, K.shade(w.color, -0.3));
    c.fillStyle = mg; c.fillRect(-60, 24, 120, 30); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-60, 26, 120, 5);
    c.restore();
    c.beginPath(); c.ellipse(0, 0, 54, 50, 0, 0, 7); c.lineWidth = 5; c.strokeStyle = K.INK; c.stroke();
    // arm
    const armA = snap > 0 ? -0.9 : w.charging ? -0.3 : Math.sin(t * 4 + w.i) * 0.15;
    c.save(); c.translate(26, -6); c.rotate(armA); K.gloss(c, -6, -6, 22, 40, '#f4c08e', { r: 11, shadow: false, lw: 3.5 }); c.restore();
    c.restore();
    // head
    c.save(); c.translate(18, -138 + (charge > 0 ? -charge * 6 : 0)); c.rotate(charge > 0 ? -charge * 0.35 : snap * 0.3);
    const red = Math.min(1, charge * 1.1);
    const hg = c.createRadialGradient(-8, -10, 4, 0, 0, 34);
    hg.addColorStop(0, '#ffe7cf'); hg.addColorStop(0.7, red > 0 ? `rgb(${247},${Math.round(201 - red * 80)},${Math.round(154 - red * 70)})` : '#f7c99a'); hg.addColorStop(1, '#d9915e');
    c.fillStyle = hg; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.lineWidth = 4.5; c.strokeStyle = K.INK; c.stroke();
    // topknot
    c.fillStyle = '#1b1233'; c.beginPath(); c.ellipse(-6, -32, 16, 8, -0.2, 0, 7); c.fill(); c.beginPath(); c.ellipse(-2, -42, 7, 9, 0.3, 0, 7); c.fill();
    // face
    if (w.out) K.eyes(c, 6, -2, 15, { x: true });
    else if (charge > 0.3) { // ah... ah... squinting
      c.strokeStyle = K.INK; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-6, -4); c.lineTo(2, 0); c.lineTo(-6, 4); c.moveTo(18, -4); c.lineTo(10, 0); c.lineTo(18, 4); c.stroke();
    } else K.eyes(c, 6, -4, 15, { lx: 1, blink: w.blink < 0, angry: snap === 0 && Math.abs(w.vx) > 60 });
    // nose & mouth
    c.fillStyle = red > 0.5 ? '#ff6b6b' : '#e9a070'; c.beginPath(); c.arc(16, 6, 5 + red * 3, 0, 7); c.fill();
    c.fillStyle = K.INK;
    if (snap > 0.2) { c.beginPath(); c.ellipse(14, 18, 9, 11 * snap, 0, 0, 7); c.fill(); }
    else if (charge > 0) { c.beginPath(); c.ellipse(12, 18, 5 + charge * 3, 3 + charge * 5, 0, 0, 7); c.fill(); }
    else { c.lineWidth = 3; c.strokeStyle = K.INK; c.beginPath(); c.arc(10, 14, 6, 0.2, Math.PI - 0.2); c.stroke(); }
    c.fillStyle = 'rgba(255,90,110,.45)'; c.beginPath(); c.arc(-10, 10, 6, 0, 7); c.arc(24, 10, 4, 0, 7); c.fill();
    if (w.mega) { c.fillStyle = '#ffd23f'; for (let i = 0; i < 5; i++) { const a = t * 3 + i * 1.25; c.beginPath(); c.arc(Math.cos(a) * 46, Math.sin(a) * 46, 4, 0, 7); c.fill(); } }
    c.restore();
    c.restore();
    // charge meter + "ah... ah..."
    if (w.charging && !w.out) {
      const x = w.x - 40, y = w.y - 205;
      K.rr(c, x, y, 80, 12, 6); c.fillStyle = 'rgba(22,13,46,.8)'; c.fill();
      K.rr(c, x + 2, y + 2, 76 * Math.min(1, w.charge / 1.25), 8, 4); c.fillStyle = w.charge > 1 ? '#ff4d4d' : w.charge > 0.6 ? '#ffb31a' : '#7cff6b'; c.fill();
      const txt = 'ah' + '.'.repeat(1 + Math.floor(w.charge * 4) % 4) + (w.charge > 0.5 ? ' AH' : '') + (w.charge > 0.9 ? 'H!' : '');
      K.text(c, txt, w.x, y - 8, 18 + w.charge * 6, '#fff', { shine: false, lw: 5, shadow: false });
    }
    if (!w.out) { c.save(); c.font = '600 14px "Fredoka", sans-serif'; c.textAlign = 'center'; const tw = c.measureText(w.name).width + 16; K.rr(c, w.x - tw / 2, w.y + 14, tw, 20, 10); c.fillStyle = w.color; c.fill(); c.fillStyle = '#fff'; c.fillText(w.name, w.x, w.y + 29); c.restore(); }
  }
  function drawPollen() {
    for (const p of pollen) {
      K.glow(c, p.x, p.y, 40, '#ffd23f', 0.5);
      c.save(); c.translate(p.x, p.y); c.rotate(t * 2);
      for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.fillStyle = '#ff9ecf'; c.beginPath(); c.ellipse(0, -11, 6, 10, 0, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = K.INK; c.stroke(); }
      K.glossCircle(c, 0, 0, 8, '#ffd23f', { shadow: false, lw: 2 });
      c.restore();
    }
  }
  function drawHUD() {
    for (const i of [0, 1]) {
      if (!P[i]) continue;
      const right = i === 1, x = right ? VW - 18 : 18;
      const w = K.chip(c, x, 16, (mode === '1p' && i === 1 ? 'cpu · ' + DIFF[save.diff].name : P[i].name), score[i] + ' / 3', { align: right ? 'right' : 'left', color: P[i].color });
      if (P[i].mega) K.caps(c, 'mega sneeze ready', right ? VW - 18 : 18, 92, 9, K.ED.gold2, right ? 'right' : 'left');
    }
    K.chip(c, VW / 2, 16, 'round', String(round), { align: 'center' });
    if (ringL > RING_L + 1) K.caps(c, 'the ring is shrinking', VW / 2, 92, 9, '#ffb3c0', 'center');
  }
  function drawBanner(dt) {
    if (!banner) return; banner.t += dt;
    c.save(); c.shadowColor = 'rgba(20,10,5,.55)'; c.shadowBlur = 22; c.shadowOffsetY = 6;
    K.serif(c, banner.text, VW / 2, 200, banner.text.length > 14 ? 64 : 100, K.ED.paper, { align: 'center', rise: Math.min(1, banner.t * 1.6) });
    if (banner.sub && banner.t > 0.7) K.serif(c, banner.sub, VW / 2, 280, 72, K.ED.gold2, { align: 'center', italic: true, rise: Math.min(1, (banner.t - 0.7) * 2) });
    c.restore();
  }
  function demoScene() {
    drawArena();
    const a = { ...wrestler(0), x: 380, charging: true, charge: 0.5 + 0.5 * Math.abs(Math.sin(t)), name: '' }, b = { ...wrestler(1), x: 600, name: '' };
    drawWrestler(a); drawWrestler(b);
  }
  function drawTitle() {
    K.edTitle(c, {
      t: screenT, VW, VH, ui, kicker: 'Honk Arcade · Versus · 1 or 2 players', words: ['Sneeze', 'Sumo'],
      blurb: 'Hold to charge, let go to sneeze. Blast your rival out of the ring, but every sneeze pushes you back too.',
      scene: demoScene, caption: ['CPU level', DIFF[save.diff].name],
      primary: { id: '1p', label: '1 Player' },
      secondary: [{ id: '2p', label: '2 Players' }, { id: 'diff', label: 'CPU: ' + DIFF[save.diff].name }, { id: 'sound', label: save.on ? 'Sound on' : 'Sound off' }],
      stats: [[String(save.wins), 'wins vs cpu'], [String(save.played), 'matches'], [String(save.nightmareWins || 0), 'nightmare wins']],
      note: K.isTouch() ? 'stick to shuffle · hold achoo · hop to dodge' : 'p1: a d w, hold s · p2: arrows, hold down'
    });
  }
  function drawMatchEnd(dt) {
    endT += dt;
    const w = score[0] > score[1] ? 0 : 1;
    const title = mode === '1p' ? (w === 0 ? ['Yoko', 'zuna'] : ['CPU', 'wins']) : (w === 0 ? ['Player 1', 'wins'] : ['Player 2', 'wins']);
    const b = K.edCard(c, VW, VH, endT, { kicker: 'Match over' + (mode === '1p' ? ' · ' + DIFF[save.diff].name : ''), title: title[0], title2: title[1], w: 560, h: 420 });
    K.edStats(c, b.x + 36, b.y + 300, b.w - 72, [[score[0] + ' – ' + score[1], 'final score'], [round, 'rounds'], [save.wins, 'total wins']], endT);
    if (endT > 0.5) { ui.pill('again', 'Rematch', b.x + 36, b.y + b.h - 78); ui.pill('menu', 'Menu', b.x + 236, b.y + b.h - 78, { kind: 'outline', size: 11 }); }
  }
  ui.bind(document.getElementById('c'), (id) => {
    A.unlock(); if (!id) return;
    if (A.ctx) A.tone('square', 700, A.t, 0.05, 0.1);
    if (id === '1p') go('1p'); else if (id === '2p') go('2p');
    else if (id === 'diff') { save.diff = (save.diff + 1) % 4; save.persist(); }
    else if (id === 'sound') { save.on = !save.on; A.apply(); save.persist(); }
    else if (id === 'again') go(mode); else if (id === 'menu') wipe.go('Sneeze Sumo', () => { state = 'title'; screenT = 0; A.music(null); });
    else if (id === 'resume') state = 'fight';
  });

  function go(m) { if (wipe.active) return; wipe.go('Hakkeyoi', () => startMatch(m)); }
  // ---------- loop ----------
  let last = performance.now();
  function tick(dt) {
    if (slow > 0) { slow -= dt; dt *= 0.25; }
    if (state === 'intro') { if (banner.t > 1.5) { state = 'fight'; banner = null; if (A.ctx) { A.tone('square', 660, A.t, 0.12, 0.15); A.tone('square', 990, A.t + 0.12, 0.2, 0.15); } } }
    if (state === 'fight' || state === 'roundEnd' || state === 'intro') { const n = Math.ceil(dt / (1 / 120)); for (let i = 0; i < n; i++) step(dt / n); }
    if (state === 'roundEnd') {
      endT += dt;
      if (endT > 2.4) {
        if (score[0] >= 3 || score[1] >= 3) { state = 'match'; endT = 0; banner = null; save.played++; if (mode === '1p' && score[0] > score[1]) { save.wins++; if (save.diff === 3) save.nightmareWins++; } save.persist(); parts.confetti(VW / 2, 200, 120); }
        else { round++; startRound(); }
      }
    }
    parts.update(dt); pops.update(dt); shake = Math.max(0, shake - dt * 30); zoom += (1 - zoom) * Math.min(1, dt * 4);
    pad.show(state === 'fight' && mode === '1p'); K.menuMode(state === 'title' || state === 'match' || state === 'pause');
    keys.endFrame();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; screenT += dt;
    tick(dt);
    S.begin(); ui.frame();
    if (state === 'title') { drawTitle(); wipe.draw(c, VW, VH, dt); S.end(); return; }
    c.save();
    c.translate(VW / 2, VH / 2); c.scale(zoom, zoom); c.translate(-VW / 2, -VH / 2);
    if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawArena(); drawPollen(); for (const w of P) drawWrestler(w); parts.draw(c); pops.draw(c);
    c.restore();
    K.vignette(c, VW, VH, 0.3);
    drawHUD(); drawBanner(dt);
    if (state === 'pause') { pauseT += dt; const b = K.edCard(c, VW, VH, pauseT, { kicker: 'Paused', title: 'Blow your', title2: 'nose', w: 460, h: 300 }); ui.pill('resume', 'Resume', b.x + 36, b.y + 216); ui.pill('menu', 'Menu', b.x + 230, b.y + 216, { kind: 'outline', size: 11 }); } else pauseT = 0;
    if (state === 'match') drawMatchEnd(dt);
    wipe.draw(c, VW, VH, dt);
    S.end();
  }
  window.__ss = { get state() { return state; }, startMatch, sim(sec) { for (let i = 0; i < sec * 60; i++) { tick(1 / 60); if (banner) banner.t += 1 / 60; if (state === 'match') break; } }, get score() { return score; }, get P() { return P; } };
  document.fonts && document.fonts.ready.then(() => { const l = document.getElementById('loading'); if (l) l.remove(); });
  setTimeout(() => { const l = document.getElementById('loading'); if (l) l.remove(); }, 2000);
  if (BOT) startMatch('1p');
  requestAnimationFrame(frame);
})();
