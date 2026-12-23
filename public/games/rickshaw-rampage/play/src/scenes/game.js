// The driving scene. Fixed 60 Hz physics, living world, effects, betrayal events, ghost, scoring.
window.RR = window.RR || {};

RR.WORLD_STYLE = {
  1: { sky: [0x3a1a7a, 0xff7ab6], far: 'bg_city_far', near: 'bg_city_near', dirt: 0x4a2470, dirt2: 0x34185a, top: 0x7cff6b, road: 0x2e2648, decor: 'city', sun: 0xfff0a0 },
  2: { sky: [0x5a1580, 0xff9a3d], far: 'bg_hills_far', near: 'bg_hills_near', dirt: 0x5a2a3e, dirt2: 0x431f2f, top: 0x3df5a0, road: 0x3a2a40, decor: 'hills', sun: 0xffe08a },
  3: { sky: [0x0b0f33, 0x3a3d8a], far: 'bg_rain_far', near: 'bg_rain_near', dirt: 0x2a2450, dirt2: 0x1e1a3d, top: 0x3df5ff, road: 0x22203a, decor: 'rain', sun: null }
};

RR.GameScene = class extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.level = data.level || RR.getLevel(data.levelId || 1);
    this.isDaily = !!this.level.daily;
    this.style = RR.WORLD_STYLE[this.level.world || 1];
    this.state = 'ready'; this.elapsed = 0; this.roofHit = false; this.flipT = 0;
    this.touch = { gas: false, brake: false, lean: 0 }; this.result = null;
    this.acc = 0; this.timeScale = 1; this.slowmoT = 0; this.firstEject = true;
    this.honkT = 0; this.betrayals = 0; this.smoothCount = 0; this.mooed = 0;
    const params = new URLSearchParams(location.search);
    this.botMode = params.get('bot') ? parseFloat(params.get('bot')) : (data.botSpeed || 0);
    this.ghostRec = []; this.ghostI = 0;
  }

  create() {
    const M = Phaser.Physics.Matter.Matter; this.M = M;
    this.matter.world.setGravity(0, 1);
    this.matter.world.autoUpdate = false;
    this.data_ = RR.buildLevel(this.level);
    const d = this.data_;
    this.maxY = Math.max(...d.lines.flat().map(p => p.y));
    this.rng = new Phaser.Math.RandomDataGenerator([String(this.level.id)]);

    this.buildSky();
    this.buildTerrain();
    this.buildDecor();
    this.buildZones();
    this.buildObjects();

    this.vehicle = new RR.Vehicle(this, d.startX, d.startY - 52, { passengers: this.level.passengers, roof: this.level.roof });
    this.vehicle.fearScale = (this.level.world || 1) === 1 ? (this.level.id <= 5 ? 0.5 : 0.65) : [0, 0.65, 0.88, 1][this.level.world];
    // Hard mode: passengers scare much faster
    let hard = RR.Save.data.hard; try { if (hard == null) hard = localStorage.getItem('rr_hard') === '1'; } catch (e) {}
    if (hard) this.vehicle.fearScale *= 1.6;
    this.vehicle.sync();
    this.ghost = RR.Save.getGhost(this.level.id);
    if (this.ghost && !this.botMode) this.ghostSprite = this.add.image(0, 0, 'ghost_rk').setScale(1 / RR.R).setDepth(8).setAlpha(0.45);

    this.fx = new RR.FX(this);
    const cam = this.cameras.main;
    this.camTarget = this.add.zone(d.startX, d.startY - 60, 1, 1);
    cam.startFollow(this.camTarget, true, 0.12, 0.12);
    this.applyZoom(); this.layoutBg();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.onResize, this); RR.Audio.stopEngine(); });

    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,R,P,ESC,H');
    this.keys.SPACE.on('down', () => this.honk());
    this.keys.H.on('down', () => this.honk());
    this.keys.R.on('down', () => this.restart());
    this.keys.P.on('down', () => this.togglePause());
    this.keys.ESC.on('down', () => this.togglePause());

    this.setupContacts();
    this.events.on('passenger-lost', (p, reason) => this.onPassengerLost(p, reason));

    this.scene.launch('UI', { game: this });
    this.uiScene = this.scene.get('UI');
    RR.Audio.startEngine();
    RR.Audio.playMusic(this.level.world || 1);
    const wake = () => { RR.Audio.unlock(); RR.Audio.startEngine(); };
    this.input.keyboard.on('keydown', wake); this.input.on('pointerdown', wake);
    RR.Save.attempt(this.level.id);
    window.__rrResult = null;
    cam.fadeIn(250, 35, 27, 85);
  }

  // ======================= world building =======================
  view() {
    const W = this.scale.width, H = this.scale.height, z = this.cameras.main.zoom || 1;
    return { x: W / 2 - W / (2 * z), y: H / 2 - H / (2 * z), w: W / z, h: H / z, s: 1 / z };
  }
  buildSky() {
    const st = this.style;
    this.skyG = this.add.graphics().setScrollFactor(0).setDepth(-30);
    this.sun = st.sun ? this.add.circle(0, 0, 60, st.sun, 1).setScrollFactor(0).setDepth(-29) : null;
    if (this.sun) this.sunGlow = this.add.circle(0, 0, 110, st.sun, 0.25).setScrollFactor(0).setDepth(-29);
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      const c = this.add.image(0, 0, 'cloud').setScrollFactor(0).setDepth(-28).setAlpha(st.decor === 'rain' ? 0.35 : 0.9);
      c.homeX = Math.random(); c.homeY = 0.06 + Math.random() * 0.3; c.sp = 0.004 + Math.random() * 0.006; c.sc = 0.25 + Math.random() * 0.25;
      if (st.decor === 'rain') c.setTint(0x9aa6c4);
      this.clouds.push(c);
    }
    this.birds = [];
    if (st.decor !== 'rain') for (let i = 0; i < 5; i++) { const b = this.add.image(0, 0, 'bird').setScrollFactor(0).setDepth(-27).setScale(0.22); b.homeX = Math.random(); b.homeY = 0.12 + Math.random() * 0.18; b.ph = Math.random() * 6; this.birds.push(b); }
    this.bgFar = this.add.tileSprite(0, 0, 1024, 360, st.far).setOrigin(0, 1).setScrollFactor(0).setDepth(-26).setAlpha(0.75);
    this.bgNear = this.add.tileSprite(0, 0, 1024, 360, st.near).setOrigin(0, 1).setScrollFactor(0).setDepth(-25);
    // background traffic driving on a distant road
    this.traffic = [];
    if (st.decor !== 'hills') for (let i = 0; i < 3; i++) {
      const t = this.add.image(0, 0, i === 1 ? 'bus_bg' : 'car_bg0').setScrollFactor(0).setDepth(-24).setScale(1 / RR.R * 0.9);
      if (i === 2) t.setTint(0x9fd3ff); t.dir = i % 2 ? -1 : 1; t.fx = Math.random(); t.sp = 0.0006 + Math.random() * 0.0006; this.traffic.push(t);
    }
    this.roadBand = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.18).setOrigin(0, 0).setScrollFactor(0).setDepth(-24.5);
    if (st.decor === 'rain') {
      this.rain = this.add.graphics().setScrollFactor(0).setDepth(40);
      this.drops = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: 0.9 + Math.random() * 0.5 }));
      this.flash = this.add.rectangle(0, 0, 10, 10, 0xffffff, 0).setOrigin(0).setScrollFactor(0).setDepth(39);
      this.nextLightning = 4 + Math.random() * 5;
    }
    this.drawSky();
  }
  drawSky() {
    const st = this.style, g = this.skyG, v = this.view();
    g.clear(); g.fillGradientStyle(st.sky[0], st.sky[0], st.sky[1], st.sky[1], 1); g.fillRect(v.x, v.y, v.w, v.h);
  }
  layoutBg() {
    const v = this.view(), H = this.scale.height, W = this.scale.width;
    const horizon = H / 2 + 120;
    this.bgFar.setPosition(v.x, horizon - 30).setSize(v.w / (v.s * 0.8), 360).setScale(v.s * 0.8);
    this.bgNear.setPosition(v.x, horizon + 40).setSize(v.w / v.s, 360).setScale(v.s);
    this.roadBand.setPosition(v.x, horizon + 34).setSize(v.w, 14 * v.s);
    if (this.sun) { this.sun.setPosition(W * 0.78, H * 0.2).setScale(v.s); this.sunGlow.setPosition(W * 0.78, H * 0.2).setScale(v.s); }
    if (this.flash) this.flash.setPosition(v.x, v.y).setSize(v.w, v.h);
    this.drawSky();
  }

  buildTerrain() {
    const M = this.M, d = this.data_, T = 40, st = this.style;
    const g = this.add.graphics().setDepth(5);
    const stat = { isStatic: true, friction: 1, frictionStatic: 4, label: 'ground', collisionFilter: { group: 0, category: 0x0004, mask: 0xFFFFFFFF } };
    const deep = this.maxY + 1600;
    d.lines.forEach(line => {
      if (line.length < 2) return;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        this.matter.world.add(M.Bodies.rectangle((a.x + b.x) / 2 + nx * T / 2, (a.y + b.y) / 2 + ny * T / 2, len + 2, T, Object.assign({ angle: ang }, stat)));
        if (i > 0) this.matter.world.add(M.Bodies.circle(a.x + nx * T / 2, a.y + ny * T / 2, T / 2, Object.assign({}, stat)));
      }
      const first = line[0], last = line[line.length - 1];
      const poly = line.map(p => new Phaser.Geom.Point(p.x, p.y)).concat([new Phaser.Geom.Point(last.x, deep), new Phaser.Geom.Point(first.x, deep)]);
      g.fillStyle(st.dirt, 1); g.fillPoints(poly, true);
      // strata stripes
      for (let k = 1; k <= 4; k++) {
        g.lineStyle(10, k % 2 ? st.dirt2 : Phaser.Display.Color.IntegerToColor(st.dirt).lighten(6).color, 0.55);
        g.strokePoints(line.map(p => new Phaser.Geom.Point(p.x, p.y + 30 + k * 34)), false);
      }
      // pebbles
      for (let x = first.x; x < last.x; x += 26) { const y = this.groundY(x, line) + 40 + this.rng.between(0, 160); g.fillStyle(st.dirt2, 0.8); g.fillCircle(x + this.rng.between(-8, 8), y, this.rng.between(2, 5)); }
      // grass / curb strip, road, edge line, lane dashes
      g.lineStyle(26, st.top, 1); g.strokePoints(line.map(p => new Phaser.Geom.Point(p.x, p.y + 11)), false);
      g.lineStyle(16, st.road, 1); g.strokePoints(line.map(p => new Phaser.Geom.Point(p.x, p.y + 7)), false);
      g.lineStyle(3, 0x2a1f3d, 0.9); g.strokePoints(line.map(p => new Phaser.Geom.Point(p.x, p.y - 1)), false);
      g.lineStyle(2.5, 0xffffff, 0.55);
      let acc = 0;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let t = 0; t < len; t += 8) { const on = (acc % 46) < 22; if (on) { const u = t / len, u2 = Math.min(1, (t + 8) / len); g.lineBetween(a.x + (b.x - a.x) * u, a.y + 7 + (b.y - a.y) * u, a.x + (b.x - a.x) * u2, a.y + 7 + (b.y - a.y) * u2); } acc += 8; }
      }
      // cliff edges at pits
      g.fillStyle(0x2a1f3d, 0.25); g.fillRect(last.x - 8, last.y + 2, 8, 400); g.fillRect(first.x, first.y + 2, 8, 400);
    });
  }
  groundY(x, line) {
    const lines = line ? [line] : this.data_.lines;
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1]; if (x >= a.x && x <= b.x) return a.y + (b.y - a.y) * ((x - a.x) / Math.max(1, b.x - a.x)); }
    return null;
  }
  groundSlope(x) {
    for (const l of this.data_.lines) for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1]; if (x >= a.x && x <= b.x) return Math.atan2(b.y - a.y, b.x - a.x); }
    return null;
  }

  buildDecor() {
    const st = this.style, d = this.data_, s = 1 / RR.R, rng = this.rng;
    const busy = d.objects.map(o => o.x != null ? o.x : o.x0).concat(d.zones.map(z => z.x0));
    const sets = {
      city: ['shop0', 'shop1', 'shop2', 'shop3', 'shop4', 'lamp', 'tree', 'sign_honk', 'bush', 'lamp', 'shop1', 'shop3'],
      hills: ['tree', 'bush', 'rock', 'tree', 'sign_slow', 'bush', 'palm', 'rock'],
      rain: ['shop0', 'shop2', 'shop4', 'lamp', 'lamp', 'tree', 'sign_honk', 'shop1']
    }[st.decor];
    let x = 200;
    while (x < d.finishX + 600) {
      const y = this.groundY(x), sl = this.groundSlope(x);
      if (y != null && Math.abs(sl) < 0.12 && !busy.some(b => Math.abs(b - x) < 90)) {
        const key = rng.pick(sets);
        const img = this.add.image(x, y + 10, key).setOrigin(0.5, 1).setScale(s * (key.startsWith('shop') ? 0.95 : 0.9)).setDepth(4);
        if (st.decor === 'rain') img.setTint(0x8d97b8);
        if (key === 'lamp' && st.decor === 'rain') this.add.circle(x + 10, y + 10 - img.displayHeight + 4, 22, 0xffe9a6, 0.25).setDepth(4);
        x += img.displayWidth + rng.between(30, 140);
      } else x += 60;
    }
    // little bunting flags strung between some points (animated in update)
    this.bunting = [];
    if (st.decor !== 'hills') for (let bx = 600; bx < d.finishX; bx += rng.between(900, 1400)) {
      const y = this.groundY(bx); if (y == null) continue;
      const gfx = this.add.graphics().setDepth(4.5); this.bunting.push({ g: gfx, x: bx, y: y - 130, w: 260, ph: rng.frac() * 6 });
    }
  }

  buildZones() {
    const g = this.add.graphics().setDepth(6);
    this.slipZones = this.data_.zones.filter(z => z.type === 'slip');
    this.windZones = this.data_.zones.filter(z => z.type === 'wind');
    this.puddles = [];
    this.slipZones.forEach(z => {
      for (let x = z.x0 + 20; x < z.x1 - 20; x += 70) {
        const y = this.groundY(x); if (y == null) continue;
        const p = this.add.ellipse(x, y + 3, 56, 9, 0x7fd3ff, 0.65).setDepth(6); this.puddles.push(p);
      }
      const y0 = this.groundY(z.x0 + 30);
      if (y0 != null) this.add.image(z.x0 + 30, y0 + 10, 'sign_slow').setOrigin(0.5, 1).setScale(1 / RR.R).setDepth(4.6);
    });
    this.windStreaks = [];
    this.windZones.forEach(z => {
      const y0 = this.groundY(z.x0) || 500;
      for (let i = 0; i < 18; i++) this.windStreaks.push({ z, x: z.x0 + Math.random() * (z.x1 - z.x0), y: y0 - 20 - Math.random() * 240, sp: 7 + Math.random() * 6 });
    });
    this.windG = this.add.graphics().setDepth(7);
  }

  buildObjects() {
    const M = this.M, s = 1 / RR.R;
    this.cows = []; this.crates = []; this.planks = []; this.seesaws = []; this.palms = []; this.coconuts = []; this.fakes = [];
    this.data_.objects.forEach(o => {
      if (o.type === 'cow' || o.type === 'ambush') {
        const body = M.Bodies.rectangle(o.x, o.y - 24, 70, 44, { isStatic: true, label: 'cow', friction: 0.5 });
        this.matter.world.add(body);
        const sprite = this.add.image(o.x, o.y - 24, 'cow').setScale(s).setDepth(8);
        const cow = { body, sprite, x: o.x, y: o.y - 24, ambush: o.type === 'ambush', solid: true, mooT: 0, state: o.type === 'ambush' ? 'hidden' : 'cycle', want: 1, t: 0 };
        if (cow.ambush) { cow.want = 0; this.setCowSolid(cow, false); }
        else { cow.period = 6.0 / (o.speed || 0.7); cow.phase = (o.range || 0) / 100; }
        this.cows.push(cow);
      } else if (o.type === 'crate') {
        const body = M.Bodies.rectangle(o.x, o.y, 28, 28, { label: 'crate', density: 0.0005, friction: 0.4 });
        this.matter.world.add(body);
        this.crates.push({ body, sprite: this.add.image(o.x, o.y, 'crate').setScale(s).setDepth(8) });
      } else if (o.type === 'seesaw') {
        const maxAng = Math.asin(Math.min(0.95, 41 / (o.len / 2)));
        const body = M.Bodies.rectangle(o.x, o.y, o.len, 14, { label: 'seesaw', density: 0.002, friction: 1, frictionStatic: 4, collisionFilter: { group: 0, category: 0x0002, mask: 0xFFFFFFFB } });
        M.Body.setAngle(body, -maxAng);
        this.matter.world.add(body);
        this.matter.world.add(M.Constraint.create({ pointA: { x: o.x, y: o.y }, bodyB: body, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 }));
        this.add.triangle(o.x, o.y + 17, 0, 34, 20, 0, 40, 34, 0x8a5a35).setStrokeStyle(2, 0x2a1f3d).setDepth(7);
        const sprite = this.add.tileSprite(o.x, o.y, o.len * RR.R, 12 * RR.R, 'plank').setScale(s).setDepth(8);
        this.seesaws.push({ body, sprite, maxAng });
      } else if (o.type === 'bridge' || o.type === 'crumble') {
        const w = (o.x1 - o.x0) / o.n, crumble = o.type === 'crumble';
        for (let i = 0; i < o.n; i++) {
          const x = o.x0 + w * (i + 0.5), h = crumble ? 22 : 12;
          const body = M.Bodies.rectangle(x, o.y + h / 2, w - 1, h, { isStatic: true, label: 'plank', friction: 1, frictionStatic: 4 });
          this.matter.world.add(body);
          const sprite = this.add.image(x, o.y + h / 2, crumble ? 'crumble' : 'plank').setDisplaySize(w - 1, h).setDepth(8);
          this.planks.push({ body, sprite, touchedAt: 0, falling: false, crumble, delay: crumble ? 900 : 900 });
        }
        if (!crumble) {
          const rope = this.add.graphics().setDepth(7.5); rope.lineStyle(2.5, 0x5d4037, 1);
          rope.beginPath(); rope.moveTo(o.x0, o.y - 30); for (let x = o.x0; x <= o.x1; x += 10) rope.lineTo(x, o.y - 30 + Math.sin((x - o.x0) / (o.x1 - o.x0) * Math.PI) * 14); rope.strokePath();
          [o.x0, o.x1].forEach(px => this.add.rectangle(px, o.y - 14, 6, 34, 0x8a5a35).setStrokeStyle(2, 0x2a1f3d).setDepth(7.5));
        }
      } else if (o.type === 'palm') {
        const sprite = this.add.image(o.x, o.y + 8, 'palm').setOrigin(0.55, 1).setScale(s).setDepth(4.8);
        this.palms.push({ x: o.x, y: o.y, sprite, dropped: false, shakeT: 0 });
      } else if (o.type === 'finish') {
        this.add.image(o.x - 30, o.y + 8, 'flag').setOrigin(0.1, 1).setScale(s * 1.1).setDepth(7);
        this.add.image(o.x + 40, o.y - 130, 'banner_home').setScale(s * 1.1).setDepth(7);
        this.finishGlow = this.add.rectangle(o.x, o.y - 80, 8, 160, 0x17b890, 0.25).setDepth(6);
      } else if (o.type === 'fakefinish') {
        const flag = this.add.image(o.x - 30, o.y + 8, 'flag').setOrigin(0.1, 1).setScale(s * 1.1).setDepth(7);
        const ban = this.add.image(o.x + 40, o.y - 130, 'banner_fake').setScale(s * 1.1).setDepth(7);
        this.fakes.push({ x: o.x, flag, ban, triggered: false });
      }
    });
  }
  setCowSolid(cow, solid) {
    cow.solid = solid;
    cow.body.collisionFilter = solid ? { group: 0, category: 1, mask: 0xFFFFFFFF } : { group: 0, category: 0x8000, mask: 0 };
  }

  setupContacts() {
    const world = this.matter.world;
    const isVehicle = b => b.parent && b.parent.collisionFilter && b.parent.collisionFilter.group === this.vehicle.group;
    const handle = (pairs, start) => {
      for (const pair of pairs) {
        const a = pair.bodyA, b = pair.bodyB;
        [[a, b], [b, a]].forEach(([x, y]) => {
          if (x.label === 'wheel' && !isVehicle(y)) x.grounded = true;
          if ((x.label === 'canopy' || x.label === 'rack') && isVehicle(x) && (y.label === 'ground' || y.label === 'plank')) this.roofHit = true;
          if (start && x.label === 'base' && isVehicle(x) && y.label === 'ground' && this.vehicle.speed > 4) { const c = pair.collision.supports[0]; if (c) this.fx.sparks(c.x, c.y, 8); }
          if (y.label === 'plank' && isVehicle(x)) { const pl = this.planks.find(p => p.body === y); if (pl && !pl.touchedAt) pl.touchedAt = this.time.now; }
          if (start && y.label === 'cow' && isVehicle(x)) this.mooAt(this.cows.find(c => c.body === y), true);
          if (start && y.label === 'coconut' && isVehicle(x) && (x.label === 'canopy' || x.label === 'rack')) this.bonk(y);
          if (start && x.label === 'ragdoll' && (y.label === 'ground' || y.label === 'plank') && x.speed > 3) RR.Audio.bump(Math.min(1, x.speed / 10) * 0.5);
        });
      }
    };
    world.on('beforeupdate', () => { if (this.vehicle) this.vehicle.wheels.forEach(w => w.grounded = false); });
    world.on('collisionstart', e => handle(e.pairs, true));
    world.on('collisionactive', e => handle(e.pairs, false));
  }

  // ======================= events =======================
  honk() {
    if (this.state !== 'playing' && this.state !== 'ready') return;
    RR.Audio.honk(); this.honkT = 0.6;
    RR.Save.data.stats.honks++;
    if (RR.Save.data.stats.honks >= 50) this.achieve('honk_master');
    const v = this.vehicle; v.driver.forced = 'shout'; this.time.delayedCall(450, () => { if (v.driver) v.driver.forced = null; });
    const p = v.local(56, -40);
    this.fx.popText(p.x + 20, p.y - 10, 'HONK!', '#ffd23f', 26, -0.2);
    this.cows.forEach(c => { if (c.solid && Math.abs(c.x - v.chassis.position.x) < 420) { c.leaveAt = this.time.now + 250; } });
  }
  mooAt(cow, hit) {
    if (!cow || this.time.now - cow.mooT < 1500) return;
    cow.mooT = this.time.now; RR.Audio.moo();
    this.fx.popText(cow.x + 10, cow.y - 50, hit ? 'MOO?!' : 'MOOO', '#ffffff', 22);
    this.mooed++; RR.Save.data.stats.moos++;
    if (RR.Save.data.stats.moos >= 5) this.achieve('cow_whisperer');
  }
  bonk(body) {
    const cn = this.coconuts.find(c => c.body === body);
    if (!cn || cn.hit) return; cn.hit = true;
    RR.Audio.coconut();
    this.fx.popText(body.position.x, body.position.y - 30, 'BONK!', '#ffffff', 30);
    this.cameras.main.shake(120, 0.006);
    this.vehicle.passengers.forEach(p => { if (p.seated) p.fear = Math.min(1.05, p.fear + 0.25); });
    RR.Save.data.stats.coconuts++; this.achieve('bonk');
    this.betrayed();
  }
  betrayed() { this.betrayals++; RR.Save.data.stats.betrayals++; if (RR.Save.data.stats.betrayals >= 3) this.achieve('betrayed'); }
  onPassengerLost(p, reason) {
    (this.ejects = this.ejects || []).push(reason + '@' + Math.round(this.vehicle.chassis.position.x) + (reason === 'crash' ? ':j' + this.vehicle.lastJolt.toFixed(1) : '') + (reason === 'tilt' ? ':a' + this.vehicle.angle.toFixed(2) : ''));
    RR.Audio.scream(p.roof ? 300 : 420 + Math.random() * 180);
    RR.Save.data.stats.ejected++;
    if (RR.Save.data.stats.ejected >= 25) this.achieve('flying_auntie');
    const lines = { fear: ['NOPE!', 'I\'M OUT!', 'BYE!', 'MY CHAI!', 'AAAAH!'], crash: ['OUCH!', 'AAAAH!'], tilt: ['WHOA!', 'AAAAH!'] }[reason] || ['AAAAH!'];
    const pos = p.ragdoll.pos;
    this.fx.popText(pos.x, pos.y - 40, Phaser.Utils.Array.GetRandom(lines), '#ffffff', 26);
    this.cameras.main.shake(150, 0.006);
    const v = this.vehicle; v.driver.forced = 'shout'; this.time.delayedCall(700, () => { if (v.driver) v.driver.forced = null; });
    if (this.firstEject && this.state === 'playing') { this.firstEject = false; this.slowmo(0.9); }
    this.uiScene.flashPortrait && this.uiScene.flashPortrait(p);
  }
  slowmo(dur) {
    this.slowmoT = dur;
    const cam = this.cameras.main;
    this.tweens.add({ targets: cam, zoom: this.baseZoom * 1.15, duration: 220, yoyo: true, hold: dur * 1000 - 300, ease: 'Sine.easeInOut' });
  }
  achieve(id) {
    if (this.botMode) return;
    if (RR.Save.unlock(id)) { const a = RR.ACHIEVEMENTS.find(x => x.id === id); RR.Audio.achievement(); this.uiScene.toastAchievement && this.uiScene.toastAchievement(a); }
  }

  // ======================= camera =======================
  applyZoom() {
    const W = this.scale.width, H = this.scale.height;
    this.baseZoom = H > W ? Phaser.Math.Clamp(W / 520, 0.6, 1.25) : Phaser.Math.Clamp(Math.min(W / 820, H / 470), 0.6, 1.6);
    this.cameras.main.setZoom(this.baseZoom);
  }
  onResize() { this.applyZoom(); this.layoutBg(); }

  readInput() {
    if (this.botMode) return this.autopilot();
    const k = this.keys;
    return {
      gas: k.RIGHT.isDown || k.D.isDown || this.touch.gas,
      brake: k.LEFT.isDown || k.A.isDown || this.touch.brake,
      lean: (k.UP.isDown || k.W.isDown) ? -1 : ((k.DOWN.isDown || k.S.isDown) ? 1 : this.touch.lean)
    };
  }
  // Test autopilot (?bot=speed): drives at a capped speed, levels out in the air, honks at cows.
  autopilot() {
    const v = this.vehicle, c = v.chassis, ang = v.angle, x = c.position.x;
    const inp = { gas: false, brake: false, lean: 0 };
    if (!this.gapStarts) { const cr = this.data_.objects.filter(o => o.type === 'crumble' || o.type === 'bridge').map(o => o.x0); this.gapStarts = this.data_.lines.slice(0, -1).map(l => l[l.length - 1].x).filter(gx => !cr.some(c => Math.abs(c - gx) < 2)); }
    const jumpAhead = this.gapStarts.some(gx => gx - x > -60 && gx - x < 680);
    const maxV = jumpAhead ? 99 : this.botMode;
    const cowAhead = this.cows.find(cw => cw.solid && cw.x - x > 0 && cw.x - x < 260);
    if (cowAhead) { if (cowAhead.ambush && !cowAhead.leaveAt && this.honkT <= 0) this.honk(); inp.brake = c.velocity.x > 0.3; return inp; }
    if (this.botMode === 98) { inp.gas = true; if (cowAhead) { inp.gas = false; inp.brake = true; } return inp; } // beginner: full gas, no air control
    if (v.airborne) { if (ang > 0.12) inp.lean = -1; else if (ang < -0.12) inp.lean = 1; return inp; }
    const sp = c.velocity.x;
    // skilled driving: read the road ahead and ease off before rough bits, more when passengers are scared
    let rough = 0;
    for (let dx = 40; dx < 300; dx += 20) { const a = this.groundSlope(x + dx), b = this.groundSlope(x + dx + 20); if (a != null && b != null) rough = Math.max(rough, Math.abs(b - a)); }
    let limit = maxV;
    if (!this.crumbleXs) this.crumbleXs = this.data_.objects.filter(o => o.type === 'crumble').map(o => [o.x0, o.x1]);
    const onCrumble = this.crumbleXs.some(([a, b]) => x > a - 300 && x < b + 40);
    if (!jumpAhead) {
      if (rough > 0.12) limit = Math.min(limit, 4.2 - v.maxFear * 2);
      if (v.maxFear > 0.45) limit = Math.min(limit, 3.2);
      if (v.maxFear > 0.75) limit = Math.min(limit, 2.2);
      if (this.slipZones.some(z => x > z.x0 - 80 && x < z.x1)) limit = Math.min(limit, 4.3);
      if (onCrumble) limit = Math.max(limit, 5);
      if (this.botMode >= 50) limit = maxV; // reckless mode ignores all of this
    }
    inp.gas = sp < limit && ang > -1.0;
    const downhill = (this.groundSlope(x + 60) || 0) > 0.15;
    if (sp > limit + (downhill ? 3 : 1.5) || ang > 0.75) inp.brake = sp > 0.5;
    if (ang < -0.8) inp.lean = 1;
    return inp;
  }

  // ======================= main loop =======================
  update(time, delta) {
    if (!this.vehicle) return;
    const dtReal = Math.min(delta, 50) / 1000;
    const v = this.vehicle, c = v.chassis, M = this.M;
    if (this.honkT > 0) this.honkT -= dtReal;

    if (this.state !== 'paused') {
      // slow motion
      if (this.slowmoT > 0) { this.slowmoT -= dtReal; this.timeScale = Phaser.Math.Linear(this.timeScale, 0.28, 0.3); }
      else this.timeScale = Phaser.Math.Linear(this.timeScale, 1, 0.15);
      this.matter.world.engine.timing.timeScale = this.timeScale;
      // fixed timestep
      this.acc += dtReal;
      let steps = 0;
      const inp = (this.state === 'ready' || this.state === 'playing') ? this.readInput() : { gas: false, brake: false, lean: 0 };
      this.lastInput = inp;
      if (this.state === 'ready' && (inp.gas || inp.brake)) { this.state = 'playing'; RR.Ads.gameplayStart(); this.uiScene.hideTip(); }
      while (this.acc >= 1 / 60 && steps < 4) {
        this.acc -= 1 / 60; steps++;
        const x = c.position.x;
        const inSlip = this.slipZones.some(z => x >= z.x0 && x <= z.x1);
        const wind = this.windZones.find(z => x >= z.x0 && x <= z.x1);
        if (wind && this.state === 'playing') M.Body.applyForce(c, c.position, { x: -wind.force * c.mass * 0.4, y: 0 });
        const ev = v.update(inp, inSlip, (1 / 60) * this.timeScale);
        this.handleVehicleEvents(ev, inSlip, inp);
        this.matter.world.step(1000 / 60);
        if (this.state === 'playing') { this.elapsed += (1 / 60) * this.timeScale; this.peakFear = Math.max(this.peakFear || 0, v.maxFear); }
      }
      if (this.acc > 0.1) this.acc = 0;
      this.updateObjects(time);
      if (this.state === 'playing') { this.recordGhost(); this.checkEnd(); }
    }
    v.sync();
    this.updateGhost();
    this.updateCamera(dtReal);
    this.updateAmbience(dtReal, time);
    RR.Audio.updateEngine(v.speed, this.lastInput && this.lastInput.gas);
  }

  handleVehicleEvents(ev, inSlip, inp) {
    const v = this.vehicle;
    if (ev.landed) {
      const p = v.local(0, 40);
      this.fx.dust(p.x, p.y, 6 + Math.min(10, ev.landed.jolt * 2));
      RR.Audio.bump(Math.min(1, ev.landed.jolt / 6));
      if (ev.landed.smooth && this.state === 'playing') {
        this.smoothCount++; RR.Save.data.stats.smooth++;
        RR.Audio.smooth(); this.fx.popText(p.x, p.y - 90, 'SMOOTH!', '#7CFC00', 24);
        if (RR.Save.data.stats.smooth >= 10) this.achieve('butter');
      } else if (ev.landed.jolt > 5) { this.cameras.main.shake(140, 0.008); }
    } else if (ev.jolt > 2.4 && !v.airborne) RR.Audio.bump(Math.min(1, ev.jolt / 6) * 0.6);
    // tyre dust and puddle splash while accelerating
    if (!v.airborne && inp.gas && v.speed > 1 && Math.random() < 0.25) {
      const w = v.wheels[0].position;
      if (inSlip) { this.fx.splash(w.x - 14, w.y + 14); if (Math.random() < 0.08) RR.Audio.splash(); }
      else this.fx.dust(w.x - 18, w.y + 15, 1, 0.5);
    }
    // exhaust
    v.exhaustT -= 1 / 60;
    if (v.exhaustT <= 0) { v.exhaustT = inp.gas ? 0.08 : 0.25; const e = v.local(-66, 20); this.fx.puff(e.x, e.y, inp.gas); }
  }

  updateObjects(time) {
    const v = this.vehicle, c = v.chassis, M = this.M, vx = c.position.x;
    // cows
    this.cows.forEach(cw => {
      let want;
      if (cw.ambush) {
        if (cw.state === 'hidden' && vx > cw.x - 330) { cw.state = 'in'; cw.enterAt = time; RR.Audio.moo(); this.fx.popText(cw.x, cw.y - 60, 'MOO.', '#ffffff', 24); this.betrayed(); }
        if (cw.state === 'in' && (cw.leaveAt && time > cw.leaveAt || time - cw.enterAt > 5000)) { cw.state = 'gone'; }
        want = cw.state === 'in' ? Math.min(1, (time - cw.enterAt) / 500) : (cw.state === 'gone' ? Math.max(0, cw.want - 0.04) : 0);
      } else {
        const u = ((time / 1000 / cw.period) + cw.phase) % 1;
        want = u < 0.45 ? 1 : (u < 0.55 ? 1 - (u - 0.45) / 0.1 : (u < 0.9 ? 0 : (u - 0.9) / 0.1));
        if (cw.leaveAt && time > cw.leaveAt) { cw.awayUntil = time + 2500; cw.leaveAt = 0; }
        if (cw.awayUntil && time < cw.awayUntil) want = Math.max(0, cw.want - 0.05);
      }
      if (want > 0.5 && !cw.solid && Math.abs(vx - cw.x) < 110) want = 0;
      cw.want = want;
      const solid = want > 0.5;
      if (solid !== cw.solid) this.setCowSolid(cw, solid);
      cw.sprite.setAlpha(Math.min(1, want * 1.4)).setScale(1 / RR.R * (0.75 + want * 0.25)).setPosition(cw.x + (1 - want) * 60, cw.y - (1 - want) * 18);
      cw.sprite.rotation = Math.sin(time / 180) * 0.03 * want;
      M.Body.setPosition(cw.body, { x: cw.x, y: cw.y });
    });
    this.crates.forEach(cr => cr.sprite.setPosition(cr.body.position.x, cr.body.position.y).setRotation(cr.body.angle));
    this.seesaws.forEach(sw => {
      if (Math.abs(sw.body.angle) > sw.maxAng) { M.Body.setAngle(sw.body, Math.sign(sw.body.angle) * sw.maxAng); M.Body.setAngularVelocity(sw.body, 0); }
      sw.sprite.setPosition(sw.body.position.x, sw.body.position.y).setRotation(sw.body.angle);
    });
    this.planks.forEach(p => {
      if (p.touchedAt && !p.falling && (vx - p.body.position.x > (p.crumble ? 75 : 90) || time - p.touchedAt > p.delay)) {
        p.falling = true; M.Body.setStatic(p.body, false); M.Body.setAngularVelocity(p.body, (Math.random() - 0.5) * 0.12);
        if (p.crumble) { RR.Audio.crumble(); this.fx.dust(p.body.position.x, p.body.position.y, 4); if (!this.crumbleSaid || time - this.crumbleSaid > 3000) { this.crumbleSaid = time; this.fx.popText(p.body.position.x, p.body.position.y - 70, 'UH OH...', '#ffffff', 22); this.betrayed(); } }
      }
      p.sprite.setPosition(p.body.position.x, p.body.position.y).setRotation(p.body.angle);
      if (p.falling && p.body.position.y > this.maxY + 1500) M.Body.setStatic(p.body, true);
    });
    // palms drop coconuts when you are close
    this.palms.forEach(pm => {
      if (!pm.dropped && vx > pm.x - 230) { pm.dropped = true; pm.shakeT = 0.35; this.time.delayedCall(330, () => this.dropCoconut(pm)); }
      if (pm.shakeT > 0) { pm.shakeT -= 1 / 60; pm.sprite.rotation = Math.sin(time / 25) * 0.04; } else pm.sprite.rotation = Math.sin(time / 900 + pm.x) * 0.015;
    });
    this.coconuts.forEach(cn => cn.sprite.setPosition(cn.body.position.x, cn.body.position.y).setRotation(cn.body.angle));
    // fake finish
    this.fakes.forEach(f => {
      if (!f.triggered && vx > f.x + 20) {
        f.triggered = true; this.betrayed();
        this.fx.popText(f.x + 60, this.groundY(f.x) - 160, 'LOL. NOT HERE!', '#ff5d9e', 30);
        RR.Audio.boing();
        this.tweens.add({ targets: [f.flag, f.ban], y: '+=420', angle: 25, duration: 900, ease: 'Back.easeIn' });
      }
    });
  }
  dropCoconut(pm) {
    if (!this.vehicle) return;
    const M = this.M, x = pm.x + 4, y = pm.y - 150;
    const body = M.Bodies.circle(x, y, 7, { label: 'coconut', density: 0.004, restitution: 0.35, friction: 0.5 });
    this.matter.world.add(body);
    M.Body.setVelocity(body, { x: -0.5, y: 1 });
    this.coconuts.push({ body, sprite: this.add.image(x, y, 'coconut').setScale(1 / RR.R).setDepth(13) });
    RR.Audio.whoosh();
  }

  recordGhost() {
    const c = this.vehicle.chassis;
    if ((this.ghostI++ % 3) === 0) this.ghostRec.push(Math.round(c.position.x), Math.round(c.position.y), Math.round(c.angle * 100));
  }
  updateGhost() {
    if (!this.ghostSprite || !this.ghost) return;
    const i = Math.floor(this.elapsed * 20) * 3;
    if (this.state === 'ready' || i >= this.ghost.length - 3) { this.ghostSprite.setVisible(this.state === 'ready'); if (this.state === 'ready') this.ghostSprite.setPosition(this.ghost[0], this.ghost[1]); return; }
    const f = (this.elapsed * 20) % 1;
    const x = Phaser.Math.Linear(this.ghost[i], this.ghost[i + 3], f), y = Phaser.Math.Linear(this.ghost[i + 1], this.ghost[i + 4], f);
    this.ghostSprite.setVisible(true).setPosition(x + this.vehicle.spriteOffset.x, y + this.vehicle.spriteOffset.y).setRotation(this.ghost[i + 2] / 100);
  }
  ghostProgress() {
    if (!this.ghost) return null;
    const i = Math.min(this.ghost.length - 3, Math.floor(this.elapsed * 20) * 3);
    return this.ghost[i];
  }

  updateCamera(dt) {
    const v = this.vehicle, c = v.chassis;
    const look = Phaser.Math.Clamp(c.velocity.x * 22, -120, 240);
    const ahead = Math.min(160, this.scale.width * 0.18) / this.baseZoom;
    this.camTarget.x = Phaser.Math.Linear(this.camTarget.x, c.position.x + Math.min(look, this.scale.width * 0.2) + ahead, 0.08);
    this.camTarget.y = Phaser.Math.Linear(this.camTarget.y, c.position.y - 40, 0.1);
    const cam = this.cameras.main;
    if (!this.tweens.isTweening(cam)) cam.setZoom(Phaser.Math.Linear(cam.zoom, this.baseZoom * (1 - Math.min(0.12, v.speed * 0.008)), 0.03));
  }

  updateAmbience(dt, time) {
    this.layoutBg();
    const cam = this.cameras.main, vw = this.view();
    this.bgFar.tilePositionX = cam.scrollX * 0.1 / 0.8;
    this.bgNear.tilePositionX = cam.scrollX * 0.25;
    this.clouds.forEach(cl => { cl.homeX = (cl.homeX - cl.sp * dt + 1.2) % 1.2; cl.setPosition(vw.x + (cl.homeX - 0.1) * vw.w, vw.y + cl.homeY * vw.h).setScale(cl.sc * vw.s); });
    this.birds.forEach(b => { b.homeX = (b.homeX + 0.02 * dt) % 1.1; b.setPosition(vw.x + b.homeX * vw.w, vw.y + (b.homeY + Math.sin(time / 600 + b.ph) * 0.01) * vw.h).setScale(0.22 * vw.s, 0.22 * vw.s * (0.6 + Math.abs(Math.sin(time / 120 + b.ph)) * 0.6)); });
    const horizon = this.scale.height / 2 + 120;
    this.traffic.forEach(t => { t.fx = (t.fx + t.dir * t.sp * 60 * dt + 1.3) % 1.3; t.setPosition(vw.x + (t.fx - 0.15) * vw.w, horizon + 30).setFlipX(t.dir < 0).setScale(1 / RR.R * 0.9 * vw.s); });
    this.puddles.forEach((p, i) => p.setAlpha(0.5 + Math.sin(time / 300 + i) * 0.15));
    this.bunting.forEach(b => {
      b.g.clear(); b.g.lineStyle(1.5, 0x2a1f3d, 0.8);
      const sag = 22, cols = [0xff5d9e, 0xffd23f, 0x4ecdc4, 0xff9f1c, 0x9b5de5];
      b.g.beginPath(); for (let i = 0; i <= 20; i++) { const u = i / 20; b.g.lineTo(b.x + u * b.w, b.y + Math.sin(u * Math.PI) * sag); } b.g.strokePath();
      for (let i = 1; i < 12; i++) { const u = i / 12, x = b.x + u * b.w, y = b.y + Math.sin(u * Math.PI) * sag, sw = Math.sin(time / 200 + i + b.ph) * 3; b.g.fillStyle(cols[i % 5], 1); b.g.fillTriangle(x - 6, y, x + 6, y, x + sw, y + 14); }
    });
    // wind streaks
    if (this.windStreaks.length) { const g = this.windG; g.clear(); g.lineStyle(2.5, 0xffffff, 0.55); this.windStreaks.forEach(s => { s.x -= s.sp; if (s.x < s.z.x0) s.x = s.z.x1; g.lineBetween(s.x, s.y, s.x + 50, s.y); }); }
    // rain + lightning
    if (this.rain) {
      const g = this.rain; g.clear(); g.lineStyle(2 * vw.s, 0xc8dcff, 0.55);
      this.drops.forEach(d => { d.y += d.s * dt * 1.4; d.x -= d.s * dt * 0.25; if (d.y > 1) { d.y = 0; d.x = Math.random() * 1.2; } if (d.x < 0) d.x += 1.2; const x = vw.x + d.x * vw.w, y = vw.y + d.y * vw.h; g.lineBetween(x, y, x - 4 * vw.s, y + 16 * vw.s); });
      this.nextLightning -= dt;
      if (this.nextLightning < 0) { this.nextLightning = 6 + Math.random() * 8; this.flash.setAlpha(0.7); this.tweens.add({ targets: this.flash, alpha: 0, duration: 400 }); this.time.delayedCall(250, () => RR.Audio.crash()); }
    }
    if (this.finishGlow) this.finishGlow.setAlpha(0.15 + Math.sin(time / 200) * 0.1);
    // speed lines
    if (this.vehicle.speed > 8.5 && Math.random() < 0.3) { const c = this.vehicle.chassis; this.fx.speedLine(c.position.x + 120, c.position.y - 60 + Math.random() * 100); }
  }

  checkEnd() {
    const v = this.vehicle, c = v.chassis;
    if (c.position.x >= this.data_.finishX) return v.aboard > 0 ? this.win() : this.fail('Everyone jumped out before the drop point!');
    if (c.position.y > this.maxY + 700) return this.fail('You fell off the road!');
    if (this.roofHit) return this.fail('The rickshaw flipped over!');
    if (Math.abs(v.angle) > 2.3) { if ((this.flipT += 1 / 60) > 0.8) return this.fail('The rickshaw flipped over!'); } else this.flipT = 0;
    if (v.aboard === 0 && !this.allLostAt) this.allLostAt = this.elapsed;
    if (this.allLostAt && this.elapsed - this.allLostAt > 1.4) return this.fail('Everyone jumped out! Scared passengers leave.');
    if (this.elapsed > 240) return this.fail('Too slow! The passengers walked home.');
    if (!this.best || c.position.x > this.best.x + 40) this.best = { x: c.position.x, t: this.elapsed };
    if (this.elapsed - this.best.t > 15) return this.fail('Stuck! Try a run-up, or lean with UP / DOWN.');
  }

  win() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    const v = this.vehicle, t = Math.round(this.elapsed * 10) / 10;
    const stars = 1 + (v.lost === 0 ? 1 : 0) + (t <= this.level.target ? 1 : 0);
    const rec = this.isDaily ? RR.Save.recordDaily(this.level.dateKey, stars, t) : RR.Save.recordLevel(this.level.id, stars, t);
    if (rec.isRecord && !this.botMode) RR.Save.setGhost(this.level.id, this.ghostRec);
    RR.Ads.gameplayStop(); RR.Audio.win(); RR.Audio.playMusic('win');
    v.passengers.forEach((p, i) => { if (p.seated) { p.ch.forced = 'happy'; p.ch.setMood(0); this.time.delayedCall(i * 140, () => RR.Audio.yay(280 + i * 60)); } });
    v.driver.forced = 'happy';
    const p = v.local(0, -40); this.fx.confetti(p.x, p.y - 60);
    // achievements
    this.achieve('first_ride');
    if (v.lost === 0) this.achieve('zero_screams');
    if (this.isDaily) this.achieve('daily');
    if (rec.prevBest != null && rec.prevBest - t >= 2) this.achieve('ghostbuster');
    const S = RR.Save.data;
    [1, 2, 3].forEach(w => { if (RR.LEVELS.filter(l => l.world === w).every(l => (S.levels[l.id] || {}).done && !(S.levels[l.id] || {}).skipped)) this.achieve('world' + w); });
    if (Object.values(S.levels).filter(l => l.stars === 3).length >= 10) this.achieve('perfect10');
    RR.Save.save();
    this.result = { win: true, stars, time: t, lost: v.lost, aboard: v.aboard, total: v.passengers.length, isRecord: rec.isRecord, prevBest: rec.prevBest, target: this.level.target, smooth: this.smoothCount };
    window.__rrResult = Object.assign({ levelId: this.level.id, x: Math.round(v.chassis.position.x), finishX: this.data_.finishX, peakFear: +(this.peakFear || 0).toFixed(2), ejects: this.ejects || [] }, this.result);
    this.uiScene.showResult(this.result);
  }

  fail(reason) {
    if (this.state !== 'playing') return;
    this.state = 'failed';
    RR.Ads.gameplayStop(); RR.Audio.crash(); RR.Audio.fail(); RR.Audio.stopMusic();
    this.cameras.main.shake(250, 0.01);
    this.vehicle.driver.forced = 'dizzy';
    RR.Save.save();
    this.result = { win: false, reason, time: Math.round(this.elapsed * 10) / 10, lost: this.vehicle.lost, progress: Math.min(1, this.vehicle.chassis.position.x / this.data_.finishX) };
    window.__rrResult = Object.assign({ levelId: this.level.id, x: Math.round(this.vehicle.chassis.position.x), finishX: this.data_.finishX, peakFear: +(this.peakFear || 0).toFixed(2), ejects: this.ejects || [] }, this.result);
    this.uiScene.showResult(this.result);
  }

  togglePause() {
    if (this.state === 'playing' || this.state === 'ready') { this.prevState = this.state; this.state = 'paused'; RR.Ads.gameplayStop(); this.uiScene.showPause(true); RR.Audio.updateEngine(0, false); }
    else if (this.state === 'paused') { this.state = this.prevState; if (this.state === 'playing') RR.Ads.gameplayStart(); this.uiScene.showPause(false); }
  }
  restart() { this.scene.stop('UI'); this.scene.restart({ level: this.level }); }
  goTo(key, data) {
    RR.Audio.stopEngine();
    this.cameras.main.fadeOut(220, 35, 27, 85);
    this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.stop('UI'); this.scene.start(key, data); });
  }
  nextLevel() {
    const next = RR.getLevel(this.level.id + 1);
    RR.Ads.commercialBreak(() => {
      if (next) { this.scene.stop('UI'); this.scene.start('Game', { level: next }); }
      else this.goTo('LevelSelect', { world: 3, finished: true });
    });
  }
};
