// Wobble Waiter: carry a wobbly stack of food through a restaurant that hates you. Physics by Matter.js.
(function () {
  const M = Matter, VW = 960, VH = 540, FLOOR = 470;
  const S = K.setup(document.getElementById('c'), VW, VH), c = S.ctx;
  const save = K.SAVE('wobble_waiter_v1', { unlocked: 1, stars: {}, on: true, music: true });
  const A = new K.Synth(save);
  const BOT = /[?&]bot/.test(location.search);
  const SONG = { bpm: 120, bass: [48, 48, 55, 48, 53, 53, 60, 53, 50, 50, 57, 50, 55, 55, 62, 59], lead: [72, -1, 76, 79, 77, -1, 76, -1, 74, -1, 72, 74, 76, -1, -1, -1, 72, -1, 76, 79, 81, -1, 79, 77, 76, -1, 74, -1, 72, -1, -1, -1], leadType: 'triangle', hat: true };
  const parts = new K.Particles(), pops = new K.Pops(), ui = new K.EdUI(S), wipe = new K.Wipe(); K.grain();
  let screenT = 0, pauseT = 0;
  const pad = new K.TouchPad([{ id: 'tr', label: '↻', color: '#ff8a3d' }, { id: 'tl', label: '↺', color: '#ff8a3d', col: 1 }, { id: 'jump', label: 'JUMP', color: '#4d7bff', row: 1 }]);
  const keys = new K.Keys((code) => onKey(code));

  const ITEMS = {
    plate: { w: 74, h: 10, color: '#ffffff', density: 0.002 },
    burger: { w: 46, h: 34, color: '#e9a24a' },
    cake: { w: 58, h: 40, color: '#ff9ecf' },
    cup: { w: 28, h: 38, color: '#4dd2ff' },
    glass: { w: 20, h: 46, color: '#e8f6ff' },
    pancakes: { w: 52, h: 26, color: '#f2c271' },
    orange: { r: 13, color: '#ff9a1a' },
    bottle: { w: 18, h: 58, color: '#3ccf6a' }
  };
  const LEVELS = [
    { name: 'First day', len: 1600, items: ['plate', 'burger'], obs: [['bump', 700], ['bump', 1100]] },
    { name: 'Slippery', len: 2000, items: ['plate', 'cake', 'cup'], obs: [['puddle', 750, 260], ['bump', 1450]] },
    { name: 'Mind the lamps', len: 2200, items: ['plate', 'burger', 'pancakes', 'cup'], obs: [['lamp', 850], ['bump', 1200], ['lamp', 1550]] },
    { name: 'Kitchen doors', len: 2400, items: ['plate', 'burger', 'cup', 'glass'], obs: [['door', 850], ['puddle', 1200, 200], ['door', 1750]] },
    { name: 'Cat cafe', len: 2600, items: ['plate', 'pancakes', 'cake', 'glass'], obs: [['cat', 1150], ['bump', 1500], ['lamp', 1900], ['cat', 2150]] },
    { name: 'Pigeon party', len: 2800, items: ['plate', 'pancakes', 'burger', 'cup', 'bottle'], obs: [['pigeon', 950], ['puddle', 1350, 260], ['pigeon', 1900], ['door', 2300]] },
    { name: 'Rush hour', len: 3100, items: ['plate', 'burger', 'pancakes', 'cake', 'orange'], obs: [['lamp', 750], ['door', 1250], ['cat', 1700], ['puddle', 2050, 220], ['pigeon', 2500], ['bump', 2750]] },
    { name: 'Wedding cake', len: 3500, items: ['plate', 'cake', 'cake', 'cake', 'glass'], obs: [['bump', 600], ['door', 1000], ['lamp', 1400], ['cat', 1800], ['pigeon', 2250], ['puddle', 2600, 260], ['door', 3000]] },
    // ---- hard shift ----
    { name: 'Double shift', hard: true, len: 3700, items: ['plate', 'burger', 'pancakes', 'cake', 'cup'], obs: [['pigeon', 700], ['door', 1100], ['puddle', 1400, 320], ['cat', 2000], ['lamp', 2400], ['pigeon', 2850], ['door', 3250]] },
    { name: 'Tower of terror', hard: true, len: 3100, items: ['plate', 'pancakes', 'burger', 'pancakes', 'cake', 'glass'], obs: [['bump', 500], ['lamp', 900], ['bump', 1300], ['lamp', 1700], ['cat', 2100], ['bump', 2500]] },
    { name: 'Storm night', hard: true, len: 3900, items: ['plate', 'cake', 'pancakes', 'cup', 'orange'], obs: [['puddle', 600, 420], ['pigeon', 1250], ['door', 1650], ['puddle', 2050, 420], ['cat', 2650], ['pigeon', 3050], ['door', 3450]] },
    { name: "Chef's nightmare", hard: true, len: 4400, items: ['plate', 'burger', 'pancakes', 'cake', 'cake', 'glass'], obs: [['bump', 450], ['pigeon', 800], ['door', 1150], ['lamp', 1500], ['puddle', 1800, 300], ['cat', 2300], ['lamp', 2700], ['pigeon', 3050], ['door', 3450], ['cat', 3800]] }
  ];

  let state = 'title', L = null, li = 0, engine, world, tray, items = [], obs = [], waiter, camX = 0, t = 0, shake = 0, deliverT = 0, endT = 0, result = null, banner = null, slowT = 0;

  function startLevel(i) {
    li = i; L = LEVELS[i]; state = 'play'; result = null; banner = { text: L.name, t: 0 };
    engine = M.Engine.create({ gravity: { x: 0, y: 1.15 } }); world = engine.world;
    engine.positionIterations = 10; engine.velocityIterations = 8;
    waiter = { x: 160, y: FLOOR, vx: 0, vy: 0, crouch: 0, tilt: 0, bob: 0, stagger: 0, face: 1, ground: true, step: 0, sway: 0, prevVx: 0, slide: false, mood: 0 };
    // tray: heavy body we drive by hand every step (so items ride on it with real friction)
    const base = M.Bodies.rectangle(0, 0, 132, 10), rl = M.Bodies.rectangle(-63, -8, 6, 14), rr = M.Bodies.rectangle(63, -8, 6, 14);
    tray = M.Body.create({ parts: [base, rl, rr], isStatic: true, friction: 0.9, frictionStatic: 1.2, restitution: 0.05 });
    const tp = trayTarget(); M.Body.setPosition(tray, { x: tp.x, y: tp.y }); M.Body.setAngle(tray, 0);
    const floor = M.Bodies.rectangle(L.len / 2, FLOOR + 40, L.len + 2000, 80, { isStatic: true, label: 'floor' });
    M.Composite.add(world, [tray, floor]);
    // stack the order on the tray
    items = []; let y = tp.y - 6;
    L.items.forEach((k, n) => {
      const d = ITEMS[k]; let b;
      const opt = { friction: 1, frictionStatic: 2.2, restitution: 0.02, frictionAir: 0, density: d.density || 0.0012, label: 'item' };
      if (d.r) { y -= d.r; b = M.Bodies.circle(tp.x + (n % 2 ? 6 : -6), y, d.r, opt); y -= d.r; }
      else { y -= d.h / 2; b = M.Bodies.rectangle(tp.x + (n % 2 ? 3 : -3), y, d.w, d.h, opt); y -= d.h / 2; }
      b.kind = k; items.push({ b, kind: k, broken: false, delivered: false });
      M.Composite.add(world, b);
    });
    obs = L.obs.map(([type, x, w]) => {
      const o = { type, x, w: w || 0, t: 0, active: false, done: false };
      if (type === 'lamp') { o.body = M.Bodies.circle(x, tp.y - 118, 22, { isStatic: true, label: 'lamp' }); M.Composite.add(world, o.body); }
      return o;
    });
    M.Events.on(engine, 'collisionStart', (ev) => {
      for (const p of ev.pairs) {
        const a = p.bodyA, b = p.bodyB;
        const item = a.label === 'item' && b.label === 'floor' ? a : b.label === 'item' && a.label === 'floor' ? b : null;
        if (item) breakItem(item);
        if ((a.label === 'lamp' || b.label === 'lamp') && (a.label === 'item' || b.label === 'item')) { if (A.ctx) A.tone('triangle', 900, A.t, 0.3, 0.12); shake = Math.max(shake, 3); }
      }
    });
    camX = 0; deliverT = 0; t0Level = 0; A.music(SONG);
  }
  function trayTarget() {
    const w = waiter;
    return { x: w.x + 8 * w.face + w.stagger * 10, y: w.y - 196 + w.crouch * 52 + w.bob, a: w.tilt * 0.38 + K.clamp(w.swayS || 0, -0.5, 0.5) };
  }
  // Matter's friction loses grip through tall stacks; give resting food a little extra grip so
  // a calm walk is fair, while bumps, tilts and obstacles still knock things over.
  function grip(trayVx) {
    const adj = new Map(), link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); };
    for (const pr of engine.pairs.list) {
      if (!pr.isActive) continue;
      const a = pr.bodyA.parent, b = pr.bodyB.parent;
      if (Math.abs(pr.collision.normal.y) < 0.6) continue;
      // the upper body is supported by the lower one
      if (a.position.y < b.position.y) link(b, a); else link(a, b);
    }
    const seen = new Set([tray]), q = [tray];
    while (q.length) { const n = q.shift(); for (const m of adj.get(n) || []) if (!seen.has(m) && m.label === 'item') { seen.add(m); q.push(m); } }
    for (const b of seen) {
      if (b === tray) continue;
      const v = M.Body.getVelocity(b), rel = trayVx - v.x;
      if (Math.abs(rel) < 5) M.Body.setVelocity(b, { x: v.x + rel * 0.22, y: v.y });
      M.Body.setAngularVelocity(b, M.Body.getAngularVelocity(b) * 0.9);
    }
  }
  function breakItem(b) {
    const it = items.find(i => i.b === b); if (!it || it.broken) return;
    it.broken = true; M.Composite.remove(world, b);
    const d = ITEMS[it.kind];
    parts.burst(b.position.x, FLOOR - 4, 22, { speed: 380, life: 0.8, size: 5, gravity: 1200, color: [d.color, '#fff', K.shade(d.color, -0.3)], shape: 'rect' });
    pops.add(K.pick(['CRASH!', 'SMASH!', 'NOOO!', 'oops']), b.position.x, FLOOR - 70, '#ff4d6d', 30);
    shake = 8; waiter.mood = 1.5;
    if (A.ctx) { A.hiss(A.t, 0.35, 0.5, 'highpass', 3000, 1200); for (let i = 0; i < 4; i++) A.tone('triangle', 1500 + Math.random() * 1500, A.t + i * 0.04, 0.12, 0.08); }
    if (items.every(i => i.broken)) finish(false);
  }
  function finish(ok) {
    if (state !== 'play') return;
    const total = items.length, kept = items.filter(i => !i.broken).length;
    const stars = !ok ? 0 : kept === total ? 3 : kept / total >= 0.6 ? 2 : 1;
    result = { ok, kept, total, stars }; state = 'end'; endT = 0;
    if (ok) {
      save.stars[li] = Math.max(save.stars[li] || 0, stars); save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, li + 2)); save.persist();
      parts.confetti(waiter.x, 200, 90);
      if (A.ctx) [72, 76, 79, 84].forEach((m, i) => A.tone('square', 440 * Math.pow(2, (m - 69) / 12), A.t + i * 0.1, 0.25, 0.12));
    } else if (A.ctx) A.tone('sawtooth', 300, A.t, 0.8, 0.12, 80);
  }

  // ---------- input ----------
  function onKey(code) {
    A.unlock();
    if (code === 'KeyM') { save.on = !save.on; A.apply(); save.persist(); }
    if (state === 'title' && (code === 'Enter' || code === 'Space')) go(Math.min(save.unlocked, LEVELS.length) - 1);
    else if (state === 'play' && code === 'KeyR') startLevel(li);
    else if (state === 'play' && (code === 'Escape' || code === 'KeyP')) state = 'pause';
    else if (state === 'pause' && (code === 'Escape' || code === 'KeyP' || code === 'Enter')) state = 'play';
    else if (state === 'end' && endT > 0.8 && (code === 'Enter' || code === 'Space')) { if (result.ok && li + 1 < LEVELS.length) startLevel(li + 1); else startLevel(li); }
  }
  let mouseTilt = null;
  window.addEventListener('mousemove', (e) => { if (state !== 'play') return; const v = S.toView(e); mouseTilt = K.clamp((v.x - VW / 2) / (VW / 2), -1, 1); });
  function input() {
    if (BOT) return botInput();
    const k = keys.down, st = pad.stick;
    let tilt = (k.KeyE || k.ArrowUp && false ? 1 : 0) - (k.KeyQ ? 1 : 0);
    if (pad.btn.tr) tilt = 1; if (pad.btn.tl) tilt = -1;
    return {
      walk: (k.ArrowRight || k.KeyD || st.x > 0.3 ? 1 : 0) - (k.ArrowLeft || k.KeyA || st.x < -0.3 ? 1 : 0),
      tilt, mouseTilt: tilt === 0 && !K.isTouch() ? mouseTilt : null,
      jump: k.Space || k.KeyW || k.ArrowUp || pad.btn.jump || st.y < -0.6,
      crouch: k.KeyS || k.ArrowDown || st.y > 0.6
    };
  }
  // test autopilot: walk carefully, keep the stack's centre of mass over the tray
  function botInput() {
    const w = waiter, live = items.filter(i => !i.broken);
    let cx = 0; live.forEach(i => cx += i.b.position.x); cx = live.length ? cx / live.length : tray.position.x;
    const off = cx - tray.position.x;
    const ahead = obs.find(o => !o.done && o.x - w.x > -40 && o.x - w.x < 260);
    let walk = w.x < L.len - 330 ? 1 : (w.x < L.len - 250 && Math.abs(w.vx) < 40 ? 1 : 0), jump = false, crouch = false;
    if (off > 26) walk = 1; else if (off < -22) walk = 0; // ease off so the stack catches up
    if (t0Level < 0.6) walk = 0;
    for (const o of obs) {
      const d = o.x - w.x;
      if (o.type === 'cat' && o.active && o.cx - w.x < 120 && o.cx - w.x > 0 && w.ground) { jump = true; crouch = false; }
      if (o.type === 'lamp' && d < 230 && d > -70) crouch = true;
      if (o.type === 'pigeon' && o.active && o.body && o.body.position.x - w.x < 400 && o.body.position.x - w.x > -80) crouch = true;
      if (o.type === 'door' && d < 150 && d > 25 && !(o.t % 2.6 > 1.35 && o.t % 2.6 < 1.9)) walk = Math.min(walk, 0);
    }
    if (jump) crouch = false;
    return { walk, tilt: K.clamp(-off / 40 - tray.angle * 1.5, -1, 1), jump, crouch, mouseTilt: null };
  }
  const doorClosed = (o) => (o.t % 2.6) < 1.3;

  // ---------- simulation ----------
  let t0Level = 0;
  function step(dt) {
    t0Level += dt;
    const w = waiter, inp = input();
    // obstacles
    let friction = 3.2, slide = false;
    for (const o of obs) {
      o.t += dt;
      if (o.type === 'puddle' && w.x > o.x && w.x < o.x + o.w && w.ground) { friction = 0.6; slide = true; }
      if (o.type === 'bump' && !o.done && Math.abs(w.x - o.x) < 18 && w.ground) { o.done = true; w.vy = -170; w.ground = false; if (A.ctx) A.tone('sine', 120, A.t, 0.1, 0.4, 60); }
      if (o.type === 'door') { if (doorClosed(o) && Math.abs(w.x - o.x) < 34 && w.stagger <= 0) { w.vx = -Math.sign(o.x - w.x || 1) * 340; w.stagger = 0.6; w.sway += 0.3 * Math.sign(o.x - w.x); shake = 8; pops.add('BONK!', w.x, w.y - 220, '#fff', 30); if (A.ctx) A.tone('sine', 100, A.t, 0.2, 0.6, 40); } }
      if (o.type === 'cat') {
        if (!o.active && !o.done && o.x - w.x < 520) { o.active = true; o.cx = o.x + 300; }
        if (o.active) { o.cx -= 330 * dt; if (Math.abs(o.cx - w.x) < 30 && w.ground && w.stagger <= 0) { w.stagger = 0.8; w.vx *= -0.4; w.sway += K.pick([-0.35, 0.35]); w.vy = -160; w.ground = false; pops.add('MEOW!', w.x, w.y - 220, '#ffd23f', 30); shake = 10; if (A.ctx) A.tone('sawtooth', 700, A.t, 0.3, 0.12, 1200); } if (o.cx < w.x - 700) { o.active = false; o.done = true; } }
      }
      if (o.type === 'pigeon') {
        if (!o.active && !o.done && o.x - w.x < 560) {
          o.active = true; const tp = trayTarget();
          o.body = M.Bodies.circle(w.x + 620, tp.y - 70, 15, { label: 'pigeon', density: 0.004, frictionAir: 0, collisionFilter: { group: -1 } });
          o.body.collisionFilter = { category: 2, mask: 1 }; M.Body.setInertia(o.body, Infinity);
          M.Composite.add(world, o.body); if (A.ctx) A.tone('square', 1200, A.t, 0.1, 0.08, 900);
        }
        if (o.active && o.body) { M.Body.setVelocity(o.body, { x: -6.5, y: Math.sin(o.t * 6) * 0.6 }); if (o.body.position.x < w.x - 800) { M.Composite.remove(world, o.body); o.body = null; o.active = false; o.done = true; } }
      }
      if (o.type === 'lamp' && o.x < w.x - 100) o.done = true;
    }
    w.slide = slide;
    // walking
    const maxS = 230, acc = slide ? 220 : 620;
    w.stagger = Math.max(0, w.stagger - dt);
    const want = (w.stagger > 0 ? 0 : inp.walk) * maxS * (w.crouch > 0.5 ? 0.55 : 1);
    if (inp.walk && w.stagger <= 0) { w.vx += K.clamp(want - w.vx, -acc * dt, acc * dt); w.face = inp.walk; }
    else w.vx *= Math.max(0, 1 - friction * dt);
    if (inp.jump && w.ground && w.stagger <= 0 && w.crouch < 0.3) { w.vy = -470; w.ground = false; if (A.ctx) A.tone('square', 320, A.t, 0.12, 0.1, 640); }
    w.crouch += ((inp.crouch ? 1 : 0) - w.crouch) * Math.min(1, dt * 10);
    w.vy += 1500 * dt; w.x += w.vx * dt; w.y += w.vy * dt;
    if (w.y >= FLOOR) { if (!w.ground && w.vy > 200) { parts.burst(w.x, FLOOR, 8, { speed: 120, life: 0.4, size: 6, gravity: -40, color: 'rgba(255,255,255,.8)', shape: 'puff' }); } w.y = FLOOR; w.vy = 0; w.ground = true; }
    w.x = K.clamp(w.x, 60, L.len - 40);
    w.step += Math.abs(w.vx) * dt * 0.045;
    w.bob = w.ground ? -Math.pow(Math.sin(w.step), 2) * 2 * Math.min(1, Math.abs(w.vx) / 120) : 0;
    // inertia: speeding up tips the tray back, braking tips it forward
    const accel = (w.vx - w.prevVx) / dt; w.prevVx = w.vx;
    w.sway += (-accel * 0.00016 - w.sway) * Math.min(1, dt * 3);
    w.swayS = (w.swayS || 0) + (w.sway - (w.swayS || 0)) * Math.min(1, dt * 5);
    // the player's tilt (keys, buttons, mouse or bot)
    const target = inp.mouseTilt != null ? inp.mouseTilt : inp.tilt;
    w.tilt += (target - w.tilt) * Math.min(1, dt * (inp.mouseTilt != null ? 12 : 6));
    w.mood = Math.max(0, w.mood - dt);
    // drive the tray
    const tp = trayTarget();
    const trayVx = (tp.x - tray.position.x) / dt / 60; // in Matter's per-frame units
    M.Body.setPosition(tray, { x: tp.x, y: tp.y }, true);
    M.Body.setAngle(tray, tp.a, true);
    M.Engine.update(engine, 1000 / 120);
    grip(trayVx);
    // items that leave the tray far below the tray line also break when they hit tables/floor (handled by collisions)
    for (const it of items) if (!it.broken && it.b.position.y > FLOOR + 60) breakItem(it.b);
    // delivery: stop at the table
    const atTable = w.x > L.len - 290;
    if (atTable && Math.abs(w.vx) < 70 && w.ground) { deliverT += dt; if (deliverT > 0.5) finish(true); } else deliverT = 0;
    camX += (K.clamp(w.x - VW * 0.38, 0, L.len - VW + 80) - camX) * Math.min(1, dt * 5);
  }

  // ---------- drawing ----------
  function drawRestaurant() {
    // back wall
    const g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#3b1d6e'); g.addColorStop(1, '#6b2f8f');
    c.fillStyle = g; c.fillRect(0, 0, VW, FLOOR);
    c.save(); c.translate(-camX * 0.5, 0);
    for (let x = -200 + Math.floor(camX * 0.5 / 240) * 240; x < camX * 0.5 + VW + 240; x += 240) {
      // windows with city lights
      K.rr(c, x + 40, 70, 150, 170, 18); c.fillStyle = '#1a0f3d'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#2a1450'; c.stroke();
      for (let k = 0; k < 6; k++) K.glow(c, x + 60 + (k * 37) % 120, 110 + (k * 53) % 110, 10, k % 2 ? '#ffd23f' : '#ff4d8d', 0.7);
    }
    c.restore();
    c.save(); c.translate(-camX * 0.8, 0);
    // neon signs along the wall
    for (let x = 300; x < (L ? L.len : 2000) + 600; x += 900) { const flick = Math.sin(t * 20 + x) > -0.95 ? 1 : 0.3; c.save(); c.globalAlpha = flick; K.glow(c, x, 300, 120, '#ff4dd8', 0.35); K.text(c, x % 1800 < 900 ? 'DINER' : 'EAT!', x, 316, 44, ['#fff', '#ff7ae0'], { shine: false, lw: 5 }); c.restore(); }
    c.restore();
    // wainscot
    c.fillStyle = '#7a3b2a'; c.fillRect(0, FLOOR - 70, VW, 70); c.fillStyle = '#9a5038'; c.fillRect(0, FLOOR - 70, VW, 8);
    // checker floor
    c.save(); c.translate(-camX, 0);
    const s0 = Math.floor(camX / 40) * 40;
    for (let x = s0 - 40; x < camX + VW + 40; x += 40) for (let r = 0; r < 2; r++) { c.fillStyle = ((x / 40 + r) % 2 === 0) ? '#f7efe0' : '#2a1f3d'; c.fillRect(x, FLOOR + r * 35, 40, 35); }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(camX - 50, FLOOR, VW + 100, 6);
    c.restore();
  }
  function drawObstacles() {
    c.save(); c.translate(-camX, 0);
    for (const o of obs) {
      if (o.type === 'puddle') {
        c.fillStyle = 'rgba(120,220,255,.55)'; c.beginPath(); c.ellipse(o.x + o.w / 2, FLOOR + 6, o.w / 2, 9, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(o.x + o.w * 0.3, FLOOR + 3, o.w * 0.1, 2, 0, 0, 7); c.fill();
        // wet floor sign
        const sx = o.x - 30; c.fillStyle = '#ffd23f'; c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, FLOOR); c.lineTo(sx + 16, FLOOR - 56); c.lineTo(sx + 32, FLOOR); c.closePath(); c.fill(); c.stroke();
        K.text(c, '!', sx + 16, FLOOR - 12, 22, K.INK, { shine: false, lw: 0, shadow: false });
      } else if (o.type === 'bump') {
        K.rr(c, o.x - 30, FLOOR - 8, 60, 12, 6); c.fillStyle = '#c2453a'; c.fill(); c.lineWidth = 3; c.strokeStyle = K.INK; c.stroke();
      } else if (o.type === 'door') {
        const closed = doorClosed(o), open = closed ? 0 : Math.min(1, ((o.t % 2.6) - 1.3) * 6) * Math.min(1, (2.6 - (o.t % 2.6)) * 6);
        c.fillStyle = '#2a1450'; c.fillRect(o.x - 46, FLOOR - 250, 92, 250);
        const w2 = 40 * (1 - open * 0.85);
        for (const s of [-1, 1]) { const x = o.x + s * (w2 / 2) - w2 / 2 + (s < 0 ? -w2 / 2 + w2 / 2 : 0); K.gloss(c, s < 0 ? o.x - w2 : o.x, FLOOR - 220, w2, 220, '#e07a3a', { r: 6, shadow: false, lw: 4 }); }
        if (closed) K.small(c, 'KITCHEN', o.x, FLOOR - 228, 13, '#ffd23f');
        // timing light
        K.glossCircle(c, o.x, FLOOR - 262, 9, closed ? '#ff4d4d' : '#7cff6b', { shadow: false, lw: 2 });
      } else if (o.type === 'lamp' && o.body) {
        const p = o.body.position; c.strokeStyle = '#1b1233'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x, 0); c.lineTo(p.x, p.y - 20); c.stroke();
        K.glow(c, p.x, p.y + 10, 90, '#ffd23f', 0.35);
        c.fillStyle = '#ff4d8d'; c.strokeStyle = K.INK; c.lineWidth = 4; c.beginPath(); c.moveTo(p.x - 28, p.y + 12); c.lineTo(p.x - 12, p.y - 20); c.lineTo(p.x + 12, p.y - 20); c.lineTo(p.x + 28, p.y + 12); c.closePath(); c.fill(); c.stroke();
        K.glossCircle(c, p.x, p.y + 14, 9, '#fff6b0', { shadow: false, lw: 2 });
      } else if (o.type === 'cat' && o.active) {
        const x = o.cx, run = Math.sin(t * 25) * 4;
        K.gloss(c, x - 28, FLOOR - 34 + Math.abs(run) * -0.5, 56, 26, '#ff9a3d', { r: 13, lw: 3.5 });
        K.glossCircle(c, x - 30, FLOOR - 44, 15, '#ff9a3d', { shadow: false, lw: 3 });
        c.fillStyle = '#ff9a3d'; c.strokeStyle = K.INK; c.lineWidth = 3; for (const e of [-8, 6]) { c.beginPath(); c.moveTo(x - 30 + e - 5, FLOOR - 54); c.lineTo(x - 30 + e, FLOOR - 66); c.lineTo(x - 30 + e + 5, FLOOR - 54); c.fill(); c.stroke(); }
        K.eyes(c, x - 34, FLOOR - 46, 9, { lx: -1 });
        c.strokeStyle = K.INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 26, FLOOR - 26); c.quadraticCurveTo(x + 46, FLOOR - 50 + run, x + 40, FLOOR - 64); c.stroke();
      } else if (o.type === 'pigeon' && o.body) {
        const p = o.body.position, flap = Math.sin(t * 30);
        K.glossCircle(c, p.x, p.y, 15, '#9aa3c7', { shadow: false, lw: 3 });
        c.fillStyle = '#7d86ad'; c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x + 4, p.y - 6 - flap * 8, 14, 6, -0.4 + flap * 0.5, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#ffb31a'; c.beginPath(); c.moveTo(p.x - 14, p.y - 2); c.lineTo(p.x - 24, p.y + 2); c.lineTo(p.x - 14, p.y + 5); c.fill();
        K.eyes(c, p.x - 6, p.y - 5, 7, { lx: -1 });
      }
    }
    // the table at the end with a hungry customer
    const tx = L.len - 150;
    c.fillStyle = 'rgba(124,255,107,.12)'; c.fillRect(L.len - 290, FLOOR - 300, 240, 300);
    K.text(c, 'STOP HERE', L.len - 170, FLOOR - 310, 22, ['#fff', '#7cff6b'], { shine: false, lw: 5 });
    K.gloss(c, tx - 70, FLOOR - 92, 140, 18, '#f7efe0', { r: 8, lw: 4 }); c.fillStyle = '#2a1f3d'; c.fillRect(tx - 6, FLOOR - 74, 12, 74);
    const cust = state === 'end' && result && result.ok;
    K.gloss(c, tx + 60, FLOOR - 120 - (cust ? Math.abs(Math.sin(t * 10)) * 20 : 0), 50, 64, '#4dd2ff', { r: 22, lw: 4 });
    K.eyes(c, tx + 85, FLOOR - 98 - (cust ? Math.abs(Math.sin(t * 10)) * 20 : 0), 11, { lx: -1, wide: !cust });
    c.restore();
  }
  function drawItem(it) {
    const b = it.b, d = ITEMS[it.kind];
    c.save(); c.translate(b.position.x - camX, b.position.y); c.rotate(b.angle);
    if (d.r) { K.glossCircle(c, 0, 0, d.r, d.color, { shadow: false, lw: 3 }); c.fillStyle = '#3ccf6a'; c.beginPath(); c.ellipse(2, -d.r, 5, 3, 0.5, 0, 7); c.fill(); c.restore(); return; }
    const w = d.w, h = d.h, x = -w / 2, y = -h / 2;
    if (it.kind === 'plate') { K.gloss(c, x, y, w, h, '#ffffff', { r: 5, shadow: false, lw: 3 }); c.fillStyle = '#4dd2ff'; c.fillRect(x + 6, y + 3, w - 12, 2); }
    else if (it.kind === 'burger') {
      K.gloss(c, x, y, w, h * 0.45, '#f0a84a', { r: 14, shadow: false, lw: 3 });
      c.fillStyle = '#5fd15f'; c.fillRect(x - 2, y + h * 0.42, w + 4, 5); c.fillStyle = '#ffd23f'; c.fillRect(x, y + h * 0.5, w, 4);
      K.rr(c, x + 1, y + h * 0.56, w - 2, 8, 4); c.fillStyle = '#7a3b1e'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = K.INK; c.stroke();
      K.gloss(c, x, y + h * 0.78, w, h * 0.22, '#e0943a', { r: 4, shadow: false, lw: 3 });
      c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(x + 8 + i * 9, y + 4 + (i % 2) * 3, 3, 2);
    } else if (it.kind === 'cake') {
      K.gloss(c, x, y + h * 0.25, w, h * 0.75, '#ffe0b8', { r: 6, shadow: false, lw: 3 });
      K.gloss(c, x - 2, y + h * 0.1, w + 4, h * 0.3, '#ff9ecf', { r: 8, shadow: false, lw: 3 });
      K.glossCircle(c, 0, y + 2, 6, '#ff3355', { shadow: false, lw: 2 });
    } else if (it.kind === 'cup') { K.gloss(c, x, y, w, h, d.color, { r: 6, shadow: false, lw: 3 }); c.fillStyle = '#fff'; c.fillRect(x + 3, y + 12, w - 6, 6); c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.moveTo(4, y); c.lineTo(9, y - 12); c.stroke(); }
    else if (it.kind === 'glass') { c.globalAlpha = 0.85; K.gloss(c, x, y, w, h * 0.55, '#c7f0ff', { r: 8, shadow: false, lw: 3 }); c.fillStyle = '#ff4d6d'; K.rr(c, x + 3, y + 8, w - 6, h * 0.3, 5); c.fill(); c.fillStyle = '#c7f0ff'; c.fillRect(-2, y + h * 0.55, 4, h * 0.35); K.rr(c, x - 2, y + h * 0.88, w + 4, 6, 3); c.fill(); c.strokeStyle = K.INK; c.lineWidth = 2; c.stroke(); }
    else if (it.kind === 'pancakes') { for (let i = 0; i < 3; i++) K.gloss(c, x, y + i * h / 3, w, h / 3, '#f2c271', { r: 4, shadow: false, lw: 2.5 }); c.fillStyle = '#ffd23f'; c.fillRect(-8, y - 3, 16, 5); c.fillStyle = '#b5651d'; c.fillRect(x + 4, y + 2, w - 8, 3); }
    else if (it.kind === 'bottle') { K.gloss(c, x, y + h * 0.3, w, h * 0.7, d.color, { r: 6, shadow: false, lw: 3 }); K.gloss(c, x + 4, y, w - 8, h * 0.35, d.color, { r: 3, shadow: false, lw: 3 }); c.fillStyle = '#fff'; c.fillRect(x + 2, y + h * 0.5, w - 4, 10); }
    c.restore();
  }
  function drawWaiter() {
    const w = waiter, x = w.x - camX, y = w.y, tp = trayTarget(), crouch = w.crouch;
    const leg = Math.sin(w.step) * 14 * Math.min(1, Math.abs(w.vx) / 100);
    c.save();
    c.fillStyle = 'rgba(20,8,40,.35)'; c.beginPath(); c.ellipse(x, FLOOR + 4, 34, 8, 0, 0, 7); c.fill();
    // legs
    c.strokeStyle = K.INK; c.lineWidth = 12; c.lineCap = 'round';
    const hip = y - 64 + crouch * 30;
    c.beginPath(); c.moveTo(x - 8, hip); c.lineTo(x - 8 + leg, y - 6); c.moveTo(x + 8, hip); c.lineTo(x + 8 - leg, y - 6); c.stroke();
    c.strokeStyle = '#2a1f3d'; c.lineWidth = 8; c.beginPath(); c.moveTo(x - 8, hip); c.lineTo(x - 8 + leg, y - 6); c.moveTo(x + 8, hip); c.lineTo(x + 8 - leg, y - 6); c.stroke();
    // body (vest + shirt)
    const lean = w.stagger > 0 ? Math.sin(t * 30) * 0.15 : -w.vx / 2000;
    c.translate(x, hip); c.rotate(lean);
    K.gloss(c, -26, -70, 52, 74, '#ffffff', { r: 22, shadow: false, lw: 4 });
    c.save(); K.rr(c, -26, -70, 52, 74, 22); c.clip(); c.fillStyle = '#1b1233'; c.fillRect(-26, -40, 14, 50); c.fillRect(12, -40, 14, 50); c.restore();
    c.fillStyle = '#ff3355'; c.beginPath(); c.moveTo(0, -60); c.lineTo(-10, -66); c.lineTo(-10, -54); c.closePath(); c.moveTo(0, -60); c.lineTo(10, -66); c.lineTo(10, -54); c.closePath(); c.fill();
    // head
    const hy = -96;
    K.glossCircle(c, 0, hy, 26, '#ffcf9e', { shadow: false, lw: 4 });
    c.fillStyle = '#1b1233'; c.beginPath(); c.ellipse(-2, hy - 20, 24, 10, 0, Math.PI, Math.PI * 2); c.fill();
    const scared = w.mood > 0 || items.some(i => !i.broken && Math.abs(i.b.angle) > 0.6);
    K.eyes(c, 6 * w.face, hy - 2, 13, { lx: w.face * 0.6, ly: -0.8, wide: scared, blink: (t % 3.3) < 0.1 });
    c.fillStyle = K.INK;
    if (w.mood > 0) { c.beginPath(); c.ellipse(4 * w.face, hy + 13, 6, 8, 0, 0, 7); c.fill(); }
    else { c.lineWidth = 3; c.strokeStyle = K.INK; c.beginPath(); c.arc(4 * w.face, hy + 9, 6, 0.2, Math.PI - 0.2); c.stroke(); }
    // moustache
    c.fillStyle = '#1b1233'; c.beginPath(); c.ellipse(4 * w.face - 6, hy + 6, 7, 3, 0.3, 0, 7); c.ellipse(4 * w.face + 6, hy + 6, 7, 3, -0.3, 0, 7); c.fill();
    c.restore();
    // arm up to the tray
    const sx = x + 20 * w.face, sy = hip - 56 - y + y + Math.sin(lean) * 0;
    c.strokeStyle = K.INK; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(tp.x - camX + 4 * w.face, tp.y + 10); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(sx, sy); c.lineTo(tp.x - camX + 4 * w.face, tp.y + 10); c.stroke();
    // the tray itself
    c.save(); c.translate(tray.position.x - camX, tray.position.y); c.rotate(tray.angle);
    K.gloss(c, -68, -5, 136, 10, '#c9ccd6', { r: 5, shadow: false, lw: 3.5 });
    K.gloss(c, -68, -16, 7, 16, '#c9ccd6', { r: 3, shadow: false, lw: 2.5 }); K.gloss(c, 61, -16, 7, 16, '#c9ccd6', { r: 3, shadow: false, lw: 2.5 });
    c.restore();
  }
  function drawHUD() {
    const kept = items.filter(i => !i.broken).length;
    K.chip(c, 18, 16, (L.hard ? 'hard · ' : '') + 'level ' + (li + 1), L.name);
    K.chip(c, VW - 18, 16, 'still on tray', kept + ' / ' + items.length, { align: 'right', color: kept === items.length ? K.ED.ink : '#b5452f' });
    const pr = K.clamp((waiter.x - 160) / (L.len - 450), 0, 1);
    c.save(); K.rr(c, VW / 2 - 150, 30, 300, 26, 13); c.fillStyle = 'rgba(239,232,220,.94)'; c.fill();
    c.fillStyle = 'rgba(30,22,17,.15)'; c.fillRect(VW / 2 - 130, 42, 260, 2); c.fillStyle = K.ED.gold; c.fillRect(VW / 2 - 130, 42, 260 * pr, 2);
    c.fillStyle = K.ED.ink; c.beginPath(); c.arc(VW / 2 - 130 + 260 * pr, 43, 5, 0, 7); c.fill(); c.restore();
    K.caps(c, 'kitchen', VW / 2 - 130, 72, 8, 'rgba(239,232,220,.8)'); K.caps(c, 'table', VW / 2 + 130, 72, 8, 'rgba(239,232,220,.8)', 'right');
    if (waiter.x > L.len - 290 && state === 'play') { c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 12; K.serif(c, deliverT > 0 ? 'Serving…' : 'Stop to serve', VW / 2, 120, 44, K.ED.paper, { align: 'center', upper: false, italic: true }); c.restore(); }
    if (li === 0 && waiter.x < 600) K.caps(c, K.isTouch() ? 'stick walk · ↺ ↻ tilt · jump · stick down duck' : 'a d walk · mouse or q e tilt the tray · space jump · s duck', VW / 2, VH - 18, 10, K.ED.paper, 'center');
  }
  function drawBanner(dt) {
    if (!banner) return; banner.t += dt; if (banner.t > 1.9) { banner = null; return; }
    c.save(); c.globalAlpha = Math.min(1, (1.9 - banner.t) * 3); c.shadowColor = 'rgba(20,10,5,.5)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
    K.caps(c, (L.hard ? 'hard shift · ' : '') + 'level ' + (li + 1), VW / 2, 150, 11, K.ED.gold2, 'center');
    K.serif(c, banner.text, VW / 2, 230, 88, K.ED.paper, { align: 'center', rise: Math.min(1, banner.t * 1.6) });
    c.restore();
  }
  function demoScene() { const keep = { L, camX }; L = LEVELS[0]; camX = 0; drawRestaurant(); c.save(); c.translate(VW / 2, 380); c.scale(1.6, 1.6); const stack = [['#fff', 80, 10], ['#ff9ecf', 60, 40], ['#4dd2ff', 30, 40], ['#ffd23f', 50, 26], ['#3ccf6a', 18, 50]]; let yy = 0; c.rotate(Math.sin(t * 2.2) * 0.1); for (const [col, w, h] of stack) { yy -= h; c.rotate(Math.sin(t * 2.2 + yy) * 0.04); K.gloss(c, -w / 2, yy, w, h, col, { r: 6, shadow: false, lw: 3 }); } c.restore(); L = keep.L; camX = keep.camX; }
  function drawTitle() {
    const total = Object.values(save.stars).reduce((a, b) => a + b, 0);
    K.edTitle(c, {
      t: screenT, VW, VH, ui, kicker: 'Honk Arcade · Physics · 12 levels', words: ['Wobble', 'Waiter'],
      blurb: 'Carry a wobbly tower of food through a restaurant that hates you. Tilt the tray, dodge the chaos, stop at the table.',
      scene: demoScene, caption: ['Next order', LEVELS[Math.min(save.unlocked, LEVELS.length) - 1].name],
      primary: { id: 'play', label: save.unlocked > 1 ? 'Continue' : 'Play' },
      secondary: [{ id: 'levels', label: 'All levels' }, { id: 'sound', label: save.on ? 'Sound on' : 'Sound off' }],
      stats: [[total + '/36', 'stars'], [Math.max(0, save.unlocked - 1) + '', 'served'], [(save.unlocked > 8 ? 'Open' : 'Locked'), 'hard shift']]
    });
  }
  function drawLevels() {
    K.paperBg(c, VW, VH, t);
    K.caps(c, 'Wobble Waiter · pick an order', 64, 70, 10, K.ED.ink2);
    K.serif(c, 'The menu', 60, 150, 84, K.ED.ink, { rise: K.ramp(screenT, 0, 0.8) });
    LEVELS.forEach((lv, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = 64 + col * 212, y = 190 + row * 104, open = i < save.unlocked;
      const a = K.ramp(screenT, 0.1 + i * 0.03, 0.5); c.save(); c.globalAlpha = a * (open ? 1 : 0.45);
      const hv = ui._hover('lvl' + i, x, y, 196, 88);
      K.rr(c, x, y + (1 - a) * 20, 196, 88, 12); c.fillStyle = hv > 0.5 && open ? K.ED.ink : 'rgba(255,255,255,.35)'; c.fill(); c.strokeStyle = lv.hard ? K.ED.gold : K.ED.line; c.lineWidth = lv.hard ? 1.5 : 1; c.stroke();
      const fg = hv > 0.5 && open ? K.ED.paper : K.ED.ink;
      K.caps(c, (lv.hard ? 'hard · ' : '') + String(i + 1).padStart(2, '0'), x + 16, y + 26, 9, lv.hard ? K.ED.gold : K.ED.mute);
      K.serif(c, lv.name, x + 14, y + 62, 30, fg);
      const st = save.stars[i] || 0; K.caps(c, open ? '★'.repeat(st) + '☆'.repeat(3 - st) : 'locked', x + 182, y + 26, 10, K.ED.gold, 'right');
      c.restore();
      if (open) ui.btns.push({ id: 'lvl' + i, x, y, w: 196, h: 88 });
    });
    ui.link('back', '← Back', 64, VH - 28, 11);
  }
  function drawEnd(dt) {
    endT += dt;
    const ok = result.ok, b = K.edCard(c, VW, VH, endT, { kicker: (L.hard ? 'Hard shift · ' : '') + 'Level ' + (li + 1) + ' · ' + L.name, title: ok ? (result.stars === 3 ? 'Perfect' : 'Order') : 'Everything', title2: ok ? (result.stars === 3 ? 'service' : 'served') : 'broke', w: 560, h: 420 });
    if (ok) K.edStats(c, b.x + 36, b.y + 300, b.w - 72, [['★'.repeat(result.stars) + '☆'.repeat(3 - result.stars), 'rating'], [result.kept + '/' + result.total, 'items saved'], [result.stars === 3 ? 'Big' : result.stars === 2 ? 'Fair' : 'None', 'tip']], endT);
    else { c.save(); c.globalAlpha = K.ramp(endT, 0.3, 0.5); K.sans(c, 'The manager would like a word. Tip: tilt against the wobble, start and stop gently.', b.x + 36, b.y + 270, 15, K.ED.ink2, 'left', b.w - 72); c.restore(); }
    if (endT > 0.5) {
      if (ok && li + 1 < LEVELS.length) { ui.pill('next', 'Next order', b.x + 36, b.y + b.h - 78); ui.pill('retry', 'Retry', b.x + 250, b.y + b.h - 78, { kind: 'outline', size: 11 }); ui.pill('menu', 'Menu', b.x + 370, b.y + b.h - 78, { kind: 'outline', size: 11 }); }
      else { ui.pill('retry', 'Try again', b.x + 36, b.y + b.h - 78); ui.pill('menu', 'Menu', b.x + 236, b.y + b.h - 78, { kind: 'outline', size: 11 }); }
    }
  }
  ui.bind(document.getElementById('c'), (id) => {
    A.unlock(); if (!id) return;
    if (A.ctx) A.tone('square', 700, A.t, 0.05, 0.1);
    if (id === 'play') go(Math.min(save.unlocked, LEVELS.length) - 1);
    else if (id === 'levels') { state = 'levels'; screenT = 0; } else if (id === 'back') { state = 'title'; screenT = 0; }
    else if (id.startsWith('lvl')) { const n = +id.slice(3); if (n < save.unlocked) go(n); }
    else if (id === 'sound') { save.on = !save.on; A.apply(); save.persist(); }
    else if (id === 'next') go(li + 1); else if (id === 'retry') go(li);
    else if (id === 'menu') wipe.go('Wobble Waiter', () => { state = 'title'; screenT = 0; A.music(null); }); else if (id === 'resume') state = 'play';
  });

  function go(n) { if (wipe.active) return; wipe.go(LEVELS[n].name, () => startLevel(n)); }
  // ---------- loop ----------
  let last = performance.now();
  function tick(dt) {
    if (state === 'play') { const n = Math.ceil(dt / (1 / 120)); for (let i = 0; i < n && state === 'play'; i++) step(dt / n); }
    parts.update(dt); pops.update(dt); shake = Math.max(0, shake - dt * 30);
    pad.show(state === 'play'); K.menuMode(state !== 'play'); keys.endFrame();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; screenT += dt;
    tick(dt);
    S.begin(); ui.frame();
    if (state === 'title' || state === 'levels') { if (state === 'title') drawTitle(); else drawLevels(); wipe.draw(c, VW, VH, dt); S.end(); return; }
    c.save(); if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawRestaurant(); drawObstacles(); drawWaiter(); for (const it of items) if (!it.broken) drawItem(it);
    c.save(); c.translate(-camX, 0); c.restore();
    c.save(); c.translate(-camX, 0); parts.draw(c); pops.draw(c); c.restore();
    c.restore();
    K.vignette(c, VW, VH, 0.3);
    drawHUD(); drawBanner(dt);
    if (state === 'pause') { pauseT += dt; const b = K.edCard(c, VW, VH, pauseT, { kicker: 'Paused', title: 'Hold that', title2: 'tray', w: 460, h: 300 }); ui.pill('resume', 'Resume', b.x + 36, b.y + 216); ui.pill('menu', 'Menu', b.x + 230, b.y + 216, { kind: 'outline', size: 11 }); } else pauseT = 0;
    if (state === 'end') drawEnd(dt);
    wipe.draw(c, VW, VH, dt);
    S.end();
  }
  window.__ww = { get state() { return state; }, startLevel, sim(sec) { for (let i = 0; i < sec * 60; i++) { tick(1 / 60); if (state !== 'play') break; } }, get result() { return result; }, get waiter() { return waiter; }, get items() { return items; }, LEVELS };
  document.fonts && document.fonts.ready.then(() => { const l = document.getElementById('loading'); if (l) l.remove(); });
  setTimeout(() => { const l = document.getElementById('loading'); if (l) l.remove(); }, 2000);
  if (BOT) startLevel(0);
  requestAnimationFrame(frame);
})();
