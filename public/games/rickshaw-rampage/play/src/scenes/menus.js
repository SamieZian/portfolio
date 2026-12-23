// Boot, title menu, level map, garage and awards.
window.RR = window.RR || {};

RR.BootScene = class extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    RR.makeAllTextures(this);
    const el = document.getElementById('loading'); if (el) el.style.display = 'none';
    RR.Ads.init().then(() => {
      RR.Ads.loadingFinished();
      const q = new URLSearchParams(location.search);
      if (q.get('level')) this.scene.start('Game', { levelId: parseInt(q.get('level'), 10) });
      else if (q.get('daily')) this.scene.start('Game', { level: RR.makeDaily(q.get('daily') === '1' ? undefined : q.get('daily')) });
      else if (q.get('scene')) this.scene.start(q.get('scene'), { world: parseInt(q.get('world') || '1', 10) });
      else this.scene.start('Menu');
    });
  }
};

// Animated street backdrop shared by menu screens.
RR.Backdrop = class {
  constructor(scene, world) {
    this.scene = scene; const st = RR.WORLD_STYLE[world || 1];
    const W = scene.scale.width, H = scene.scale.height;
    this.sky = scene.add.graphics(); this.sky.fillGradientStyle(st.sky[0], st.sky[0], st.sky[1], st.sky[1], 1); this.sky.fillRect(0, 0, W, H);
    if (st.sun) { scene.add.circle(W * 0.8, H * 0.18, 120, st.sun, 0.2); scene.add.circle(W * 0.8, H * 0.18, 64, st.sun, 1); }
    this.clouds = [0, 1, 2, 3].map(i => scene.add.image(Math.random() * W, H * (0.08 + i * 0.07), 'cloud').setScale(0.3 + Math.random() * 0.2).setAlpha(st.decor === 'rain' ? 0.35 : 0.85));
    const ground = H - 90;
    this.far = scene.add.tileSprite(0, ground - 40, W, 360, st.far).setOrigin(0, 1).setScale(1).setAlpha(0.7);
    this.far.setSize(W, 360);
    this.near = scene.add.tileSprite(0, ground + 6, W, 360, st.near).setOrigin(0, 1);
    const g = scene.add.graphics();
    g.fillStyle(st.dirt, 1); g.fillRect(0, ground, W, H - ground);
    g.fillStyle(st.top, 1); g.fillRect(0, ground - 4, W, 16);
    g.fillStyle(st.road, 1); g.fillRect(0, ground - 2, W, 22);
    g.fillStyle(0xffffff, 0.6); for (let x = 0; x < W; x += 60) g.fillRect(x, ground + 8, 28, 3);
    g.lineStyle(3, 0x2a1f3d, 1); g.lineBetween(0, ground - 4, W, ground - 4);
    this.ground = ground;
    if (st.decor === 'rain') { this.rain = scene.add.graphics().setDepth(50); this.drops = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H })); }
  }
  update(dt) {
    const W = this.scene.scale.width;
    this.far.tilePositionX += 8 * dt; this.near.tilePositionX += 30 * dt;
    this.clouds.forEach((c, i) => { c.x -= (6 + i * 3) * dt; if (c.x < -100) c.x = W + 100; });
    if (this.rain) { this.rain.clear(); this.rain.lineStyle(2, 0xc8dcff, 0.5); this.drops.forEach(d => { d.y += 500 * dt; d.x -= 80 * dt; if (d.y > this.scene.scale.height) { d.y = -10; d.x = Math.random() * (W + 100); } this.rain.lineBetween(d.x, d.y, d.x - 4, d.y + 14); }); }
  }
};

// A decorative rickshaw with passengers that drives across menus (no physics).
RR.ParadeRickshaw = class {
  constructor(scene, x, y, scale, skin) {
    this.scene = scene; const s = 1 / RR.R;
    this.c = scene.add.container(x, y).setScale(scale || 1.4);
    const back = scene.add.image(0, 0, 'rk_back_' + (skin || RR.Save.data.skin)).setScale(s);
    this.chars = ['auntie', 'grandpa', 'tourist'].map((id, i) => { const ch = new RR.Character(scene, id, 0.8); ch.root.setPosition([-42, -24, -6][i], 3); return ch; });
    this.driver = new RR.Character(scene, 'driver', 0.78); this.driver.root.setPosition(33, 2);
    this.front = scene.add.image(0, 0, 'rk_front_' + (skin || RR.Save.data.skin)).setScale(s);
    this.w1 = scene.add.image(-34, 28, 'wheel').setScale(s); this.w2 = scene.add.image(40, 28, 'wheel').setScale(s);
    this.c.add([back].concat(this.chars.map(c => c.root)).concat([this.driver.root, this.front, this.w1, this.w2]));
    this.t = 0;
  }
  setSkin(id) { this.front.setTexture('rk_front_' + id); this.list && 0; this.c.list[0].setTexture('rk_back_' + id); }
  update(dt, moods) {
    this.t += dt;
    this.w1.rotation += dt * 9; this.w2.rotation += dt * 9;
    const bump = Math.abs(Math.sin(this.t * 7)) * 1.5;
    this.front.y = -bump; this.c.list[0].y = -bump;
    this.chars.forEach((ch, i) => { ch.root.y = 3 - bump; ch.forced = moods ? moods[i] : 'happy'; ch.setMood(0); ch.update(dt, 0); });
    this.driver.root.y = 2 - bump; this.driver.forced = 'grin'; this.driver.setMood(0); this.driver.update(dt, 0);
    this.driver.armFront.rotation = -1.15; this.driver.armBack.rotation = -1;
  }
};

RR.MenuScene = class extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    const W = this.scale.width, H = this.scale.height;
    this.bd = new RR.Backdrop(this, 1);
    const sc = Math.min(1, W / 760, H / 620);
    // logo: bouncing letters
    this.letters = [];
    const word = (txt, y, size, color) => {
      const spacing = size * 0.62, x0 = W / 2 - (txt.length - 1) * spacing / 2;
      [...txt].forEach((ch, i) => { const t = RR.title(this, x0 + i * spacing, y, ch, size, color); t.baseY = y; t.i = i + this.letters.length; t.setScale(0); this.tweens.add({ targets: t, scale: 1, delay: 100 + t.i * 45, duration: 420, ease: 'Back.easeOut' }); this.letters.push(t); });
    };
    word('RICKSHAW', H * 0.13, Math.round(74 * sc), '#ffd23f');
    word('RAMPAGE', H * 0.13 + 76 * sc, Math.round(80 * sc), '#ff5d7a');
    this.add.text(W / 2, H * 0.13 + 132 * sc, 'Get everyone home. Do not scare the passengers.', { fontFamily: RR.FONT2, fontSize: Math.round(18 * sc) + 'px', color: '#ffffff', fontStyle: '600', stroke: '#160d2e', strokeThickness: 4 }).setOrigin(0.5);
    // parade rickshaw driving across the street
    this.parade = new RR.ParadeRickshaw(this, -150, this.bd.ground - 46, Math.min(1.6, 1.2 * Math.max(0.7, sc)));
    // buttons
    const by = Math.max(H * 0.45, H * 0.13 + 175 * sc), bh = Math.min(66, H * 0.11), gap = bh + Math.min(16, H * 0.025);
    const play = RR.button(this, W / 2, by, 320, bh + 6, 'PLAY', 0x17b890, () => RR.go(this, 'LevelSelect', { world: this.currentWorld() }), { size: 34 });
    this.tweens.add({ targets: play, scale: 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const dk = RR.dailyKey(), done = RR.Save.data.daily[dk];
    RR.button(this, W / 2, by + gap, 320, bh, done ? 'DAILY RIDE ✓ ' + done.best + 's' : 'DAILY RIDE  •  NEW', 0x4e8cff, () => RR.go(this, 'Game', { level: RR.makeDaily(dk) }), { size: 22 });
    RR.button(this, W / 2 - 83, by + gap * 2, 154, bh, 'GARAGE', 0xff9f1c, () => RR.go(this, 'Garage'), { size: 20 });
    RR.button(this, W / 2 + 83, by + gap * 2, 154, bh, 'AWARDS', 0x9b5de5, () => RR.go(this, 'Awards'), { size: 20 });
    // star counter + sound
    const sg = this.add.graphics(); sg.fillStyle(0x2a1f3d, 0.85); sg.fillRoundedRect(12, 12, 160, 50, 16);
    this.add.image(40, 37, 'star_on').setScale(0.5 / RR.R);
    this.add.text(64, 37, RR.Save.totalStars() + ' / ' + RR.LEVELS.length * 3, { fontFamily: RR.FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0, 0.5);
    const hardLabel = () => RR.Save.data.hard ? 'HARD: ON' : 'HARD: OFF';
    const hb = RR.button(this, W - 150, 38, 140, 48, hardLabel(), RR.Save.data.hard ? 0xc2412d : 0x5a4e8c, () => { RR.Save.data.hard = !RR.Save.data.hard; RR.Save.save && RR.Save.save(); try { localStorage.setItem('rr_hard', RR.Save.data.hard ? '1' : '0'); } catch (e) {} this.scene.restart(); }, { size: 16 });
    const snd = RR.button(this, W - 42, 38, 56, 48, RR.Audio.muted ? '🔇' : '🔊', 0x5a4e8c, () => { RR.Audio.setMuted(!RR.Audio.muted); snd.label.setText(RR.Audio.muted ? '🔇' : '🔊'); if (!RR.Audio.muted) RR.Audio.playMusic('menu'); }, { size: 20 });
    this.input.once('pointerdown', () => { RR.Audio.unlock(); RR.Audio.playMusic('menu'); });
    this.input.keyboard.once('keydown', () => { RR.Audio.unlock(); RR.Audio.playMusic('menu'); });
    RR.Audio.playMusic('menu');
    this.cameras.main.fadeIn(300, 35, 27, 85);
    RR.relayoutOnResize(this);
  }
  update(t, d) {
    const dt = d / 1000; this.bd.update(dt);
    this.letters.forEach(l => { l.y = l.baseY + Math.sin(t / 260 + l.i * 0.5) * 4; l.rotation = Math.sin(t / 400 + l.i) * 0.04; });
    const p = this.parade; p.c.x += 140 * dt; if (p.c.x > this.scale.width + 160) p.c.x = -160;
    p.update(dt);
  }
  currentWorld() { const f = RR.LEVELS.find(l => !(RR.Save.data.levels[l.id] || {}).done); return f ? f.world : 1; }
};

// ---- level map ----
RR.isUnlocked = function (id) {
  const lvl = RR.getLevel(id); if (!lvl) return false;
  if (new URLSearchParams(location.search).get('unlockall') === '1') return true;
  const world = RR.WORLDS[lvl.world - 1];
  if (RR.Save.totalStars() < world.needStars && !(RR.Save.data.levels[id] || {}).done) return false;
  if (id === 1) return true;
  return !!(RR.Save.data.levels[id - 1] || {}).done;
};

RR.LevelSelectScene = class extends Phaser.Scene {
  constructor() { super('LevelSelect'); }
  init(data) { this.worldId = data.world || 1; }
  create() {
    const W = this.scale.width, H = this.scale.height, S = RR.Save.data;
    this.bd = new RR.Backdrop(this, this.worldId);
    const world = RR.WORLDS[this.worldId - 1], stars = RR.Save.totalStars();
    RR.title(this, W / 2, 46, world.name.toUpperCase(), Math.round(Math.min(46, W / 14)));
    const wStars = RR.LEVELS.filter(l => l.world === this.worldId).reduce((a, l) => a + ((S.levels[l.id] || {}).stars || 0), 0);
    this.add.text(W / 2, 88, 'World ' + world.id + '  •  ★ ' + wStars + ' / 30', { fontFamily: RR.FONT, fontSize: '18px', color: '#ffffff', stroke: '#2a1f3d', strokeThickness: 5 }).setOrigin(0.5);
    // winding road through 10 nodes
    const levels = RR.LEVELS.filter(l => l.world === this.worldId);
    const portrait = H > W * 1.1;
    const top = 130, bottom = H - 120;
    const pts = levels.map((l, i) => {
      if (portrait) { const row = Math.floor(i / 2), col = i % 2; const rows = 5; const y = top + (bottom - top) * (row + 0.5) / rows; const x = W / 2 + ((row % 2 ? 1 - col : col) - 0.5) * Math.min(W * 0.55, 240); return { x, y }; }
      const u = i / (levels.length - 1); const x = 70 + u * (W - 140); const y = (top + bottom) / 2 + Math.sin(u * Math.PI * 2.2) * (bottom - top) * 0.32; return { x, y };
    });
    const road = this.add.graphics();
    road.lineStyle(34, 0x2a1f3d, 1); road.strokePoints(pts.map(p => new Phaser.Geom.Point(p.x, p.y)), false, false);
    road.lineStyle(26, RR.WORLD_STYLE[this.worldId].road, 1); road.strokePoints(pts.map(p => new Phaser.Geom.Point(p.x, p.y)), false, false);
    road.lineStyle(3, 0xffffff, 0.6);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let u = 0; u < 1; u += 0.2) road.lineBetween(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.x + (b.x - a.x) * (u + 0.1), a.y + (b.y - a.y) * (u + 0.1)); }
    let current = null;
    levels.forEach((l, i) => {
      const p = pts[i], open = RR.isUnlocked(l.id), rec = S.levels[l.id] || {}, boss = l.id % 10 === 0;
      const r = boss ? 36 : 30;
      const c = this.add.container(p.x, p.y);
      const g = this.add.graphics();
      const col = !open ? 0x8a84a3 : rec.done ? 0x17b890 : boss ? 0xff5d7a : 0x4e8cff;
      g.fillStyle(0x2a1f3d, 1); g.fillCircle(0, 5, r); g.fillStyle(col, 1); g.fillCircle(0, 0, r); g.lineStyle(5, 0x2a1f3d, 1); g.strokeCircle(0, 0, r);
      g.fillStyle(0xffffff, 0.3); g.fillEllipse(-8, -12, r * 0.9, r * 0.45);
      c.add(g);
      if (open) c.add(this.add.text(0, -2, String(l.id), { fontFamily: RR.FONT, fontSize: (boss ? 30 : 26) + 'px', color: '#ffffff', stroke: '#2a1f3d', strokeThickness: 5 }).setOrigin(0.5));
      else c.add(this.add.image(0, 0, 'lock').setScale(0.55 / RR.R));
      if (boss) c.add(this.add.text(0, -r - 12, 'BOSS', { fontFamily: RR.FONT, fontSize: '14px', color: '#ffd23f', stroke: '#2a1f3d', strokeThickness: 4 }).setOrigin(0.5));
      for (let k = 0; k < 3; k++) c.add(this.add.image((k - 1) * 20, r + 12 - (k === 1 ? 3 : 0), k < (rec.stars || 0) ? 'star_on' : 'star_off').setScale(0.32 / RR.R));
      c.setSize(r * 2, r * 2).setInteractive({ useHandCursor: open });
      c.on('pointerover', () => { if (open) { this.tweens.add({ targets: c, scale: 1.12, duration: 100 }); RR.Audio.hover(); this.showInfo(l, p); } });
      c.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 100 }));
      c.on('pointerup', () => { if (!open) { this.tweens.add({ targets: c, x: c.x + 6, duration: 50, yoyo: true, repeat: 2 }); return; } RR.Audio.click(); RR.go(this, 'Game', { level: l }); });
      c.setScale(0); this.tweens.add({ targets: c, scale: 1, delay: 60 * i, duration: 300, ease: 'Back.easeOut' });
      if (open && !rec.done && !current) current = { p, c };
    });
    if (current) { const ic = this.add.image(current.p.x, current.p.y - 62, 'head_driver').setScale(0.9 / RR.R * 2); this.tweens.add({ targets: ic, y: ic.y - 10, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
    // world tabs
    const tabW = Math.min(180, (W - 40) / 3);
    RR.WORLDS.forEach((w, i) => {
      const open = stars >= w.needStars || new URLSearchParams(location.search).get('unlockall') === '1';
      RR.button(this, W / 2 + (i - 1) * (tabW + 8), H - 44, tabW, 50, open ? w.name : '🔒 ' + w.needStars + ' ★', w.id === this.worldId ? 0xff9f1c : 0x5a4e8c, () => { if (open) this.scene.restart({ world: w.id }); }, { size: Math.round(Math.min(17, tabW / 9)) });
    });
    RR.button(this, 56, 40, 88, 48, '‹ BACK', 0x5a4e8c, () => RR.go(this, 'Menu'), { size: 18 });
    this.info = this.add.text(0, 0, '', { fontFamily: RR.FONT2, fontSize: '15px', color: '#ffffff', backgroundColor: '#2a1f3dee', padding: { x: 10, y: 6 }, fontStyle: '600', align: 'center' }).setOrigin(0.5, 1).setDepth(10).setVisible(false);
    this.cameras.main.fadeIn(250, 35, 27, 85);
    RR.relayoutOnResize(this, { world: this.worldId });
  }
  showInfo(l, p) {
    const rec = RR.Save.data.levels[l.id] || {};
    this.info.setText(l.name + (rec.best ? '\nBest ' + rec.best + 's' : '') + '\n' + l.passengers + ' passenger' + (l.passengers > 1 ? 's' : '') + (l.roof ? ' + roof rider' : '')).setPosition(p.x, p.y - 64).setVisible(true);
  }
  update(t, d) { this.bd.update(d / 1000); }
};

// ---- garage ----
RR.GarageScene = class extends Phaser.Scene {
  constructor() { super('Garage'); }
  create() {
    const W = this.scale.width, H = this.scale.height, S = RR.Save.data, stars = RR.Save.totalStars();
    this.bd = new RR.Backdrop(this, 2);
    RR.title(this, W / 2, 50, 'GARAGE', 52);
    this.idx = Math.max(0, RR.SKINS.findIndex(s => s.id === S.skin));
    this.car = new RR.ParadeRickshaw(this, W / 2, this.bd.ground - 66, Math.min(2.4, W / 320));
    this.nameT = RR.title(this, W / 2, H * 0.24, '', 34, '#ffffff');
    this.infoT = this.add.text(W / 2, H * 0.24 + 40, '', { fontFamily: RR.FONT2, fontSize: '18px', color: '#2a1f3d', fontStyle: '600' }).setOrigin(0.5);
    RR.button(this, W / 2 - Math.min(260, W * 0.36), H * 0.5, 64, 64, '‹', 0x5a4e8c, () => this.show(this.idx - 1), { size: 34 });
    RR.button(this, W / 2 + Math.min(260, W * 0.36), H * 0.5, 64, 64, '›', 0x5a4e8c, () => this.show(this.idx + 1), { size: 34 });
    this.action = RR.button(this, W / 2, H * 0.24 + 96, 260, 58, '', 0x17b890, () => this.act(), { size: 22 });
    RR.button(this, 56, 40, 88, 48, '‹ BACK', 0x5a4e8c, () => RR.go(this, 'Menu'), { size: 18 });
    this.stars = stars; this.show(this.idx);
    this.cameras.main.fadeIn(250, 35, 27, 85);
    RR.relayoutOnResize(this);
  }
  owned(s) { return RR.Save.data.unlockedSkins.includes(s.id) || this.stars >= s.need; }
  show(i) {
    const n = RR.SKINS.length; this.idx = (i + n) % n; const s = RR.SKINS[this.idx];
    this.car.setSkin(s.id); this.car.c.setAlpha(this.owned(s) ? 1 : 0.55);
    this.nameT.setText(s.name.toUpperCase());
    const sel = RR.Save.data.skin === s.id;
    this.infoT.setText(this.owned(s) ? (sel ? 'Your ride' : 'Unlocked') : 'Needs ' + s.need + ' ★  (you have ' + this.stars + ')');
    this.action.label.setText(this.owned(s) ? (sel ? 'SELECTED' : 'SELECT') : '▶ UNLOCK WITH AD');
    this.action.redraw(this.owned(s) ? (sel ? 0x8a84a3 : 0x17b890) : 0x9b5de5);
  }
  act() {
    const s = RR.SKINS[this.idx], S = RR.Save.data;
    if (this.owned(s)) { S.skin = s.id; if (!S.unlockedSkins.includes(s.id)) S.unlockedSkins.push(s.id); RR.Save.save(); RR.Audio.yay(); this.show(this.idx); }
    else RR.Ads.rewarded(ok => { if (ok) { S.unlockedSkins.push(s.id); S.skin = s.id; RR.Save.save(); this.show(this.idx); } });
  }
  update(t, d) { this.bd.update(d / 1000); this.car.update(d / 1000); }
};

// ---- awards ----
RR.AwardsScene = class extends Phaser.Scene {
  constructor() { super('Awards'); }
  create() {
    const W = this.scale.width, H = this.scale.height, A = RR.Save.data.achievements;
    this.bd = new RR.Backdrop(this, 3);
    const got = RR.ACHIEVEMENTS.filter(a => A[a.id]).length;
    RR.title(this, W / 2, 50, 'AWARDS', 52);
    this.add.text(W / 2, 92, got + ' / ' + RR.ACHIEVEMENTS.length + ' unlocked', { fontFamily: RR.FONT, fontSize: '18px', color: '#ffffff', stroke: '#2a1f3d', strokeThickness: 5 }).setOrigin(0.5);
    const cols = W > 900 ? 3 : W > 560 ? 2 : 1, cw = Math.min(300, (W - 30) / cols - 10), ch = 70;
    const x0 = W / 2 - (cols - 1) * (cw + 10) / 2;
    RR.ACHIEVEMENTS.forEach((a, i) => {
      const x = x0 + (i % cols) * (cw + 10), y = 140 + Math.floor(i / cols) * (ch + 10), on = !!A[a.id];
      const g = this.add.graphics(); g.fillStyle(on ? 0xfff6e0 : 0x2a1f3d, on ? 1 : 0.75); g.fillRoundedRect(x - cw / 2, y, cw, ch, 14); g.lineStyle(3, on ? 0xffd23f : 0x5a4e8c, 1); g.strokeRoundedRect(x - cw / 2, y, cw, ch, 14);
      this.add.image(x - cw / 2 + 32, y + ch / 2, on ? 'star_on' : 'lock').setScale(0.6 / RR.R);
      this.add.text(x - cw / 2 + 60, y + 12, a.name, { fontFamily: RR.FONT, fontSize: '18px', color: on ? '#2a1f3d' : '#ffffff' });
      this.add.text(x - cw / 2 + 60, y + 36, a.desc, { fontFamily: RR.FONT2, fontSize: '13px', color: on ? '#5a4e8c' : '#c9c3ee', wordWrap: { width: cw - 70 }, fontStyle: '500' });
    });
    const st = RR.Save.data.stats;
    this.add.text(W / 2, H - 60, 'Rides ' + st.plays + '  •  Wins ' + st.wins + '  •  Passengers launched ' + st.ejected + '  •  Honks ' + st.honks, { fontFamily: RR.FONT2, fontSize: '15px', color: '#ffffff', backgroundColor: '#2a1f3dcc', padding: { x: 12, y: 6 }, fontStyle: '600' }).setOrigin(0.5);
    RR.button(this, 56, 40, 88, 48, '‹ BACK', 0x5a4e8c, () => RR.go(this, 'Menu'), { size: 18 });
    this.cameras.main.fadeIn(250, 35, 27, 85);
    RR.relayoutOnResize(this);
  }
  update(t, d) { this.bd.update(d / 1000); }
};

RR.relayoutOnResize = function (scene, data) {
  let timer = null;
  const fn = () => { clearTimeout(timer); timer = setTimeout(() => scene.scene.isActive() && scene.scene.restart(data), 150); };
  scene.scale.on('resize', fn);
  scene.events.once('shutdown', () => { scene.scale.off('resize', fn); clearTimeout(timer); });
};
