// The rickshaw, its driver and its passengers.
// Physics: a compound chassis on two sprung wheels (Matter.js).
// Passengers: cut-out characters with a FEAR meter. Scare them too much and they leap out as ragdolls.
window.RR = window.RR || {};

RR.TUNING = {
  maxWheelSpin: 0.44, wheelAccel: 0.022, reverseSpin: 0.16,
  airLean: 0.0042, groundLean: 0.0012, maxLeanSpeed: 0.11,
  driveForce: 0.0011, wheelFriction: 1, slipFriction: 0.12,
  // fear (0..1 per passenger)
  fearJoltStart: 0.45,   // per-step jolts below this are ignored
  fearJolt: 0.1,         // fear per unit of jolt above the start (jolt^1.3)
  fearAir: 0.18,         // fear per second in the air
  fearTilt: 0.9,         // fear per second per radian of tilt above 0.45
  fearSpeedAt: 7.3,      // going faster than this is scary
  fearSpeed: 0.06,       // fear per second above that speed
  skidAt: 4.6,           // on wet roads, faster than this makes everyone nervous
  fearSkid: 0.3,
  calm: 0.15,            // fear lost per second while driving calmly
  smoothBonus: 0.18,     // fear removed by a smooth landing
  roofMult: 1.22,        // the roof rider is easier to scare
  crashJolt: 13,         // a jolt this big throws everyone out
  hardLanding: 7,        // a jolt this big gives everyone a big scare
  seatTipAngle: 1.35, roofTipAngle: 0.95
};
(new URLSearchParams(location.search).get('tune') || '').split(',').forEach(kv => {
  const [k, v] = kv.split(':'); if (k && v && k in RR.TUNING) RR.TUNING[k] = parseFloat(v);
});

// ---------------- Character: a cut-out puppet with a reactive face ----------------
RR.Character = class {
  constructor(scene, castId, scale, depth) {
    this.scene = scene; this.cast = RR.CAST.find(c => c.id === castId) || RR.CAST[0];
    const s = 1 / RR.R, c = this.cast;
    const img = (key, x, y, ox, oy) => scene.add.image(x, y, key).setScale(s).setOrigin(ox == null ? 0.5 : ox, oy == null ? 0.5 : oy);
    this.armBack = img('arm_' + c.id, -7, -15, 0.5, 0.12);
    this.torso = img('torso_' + c.id, 0, -9);
    this.armFront = img('arm_' + c.id, 7, -15, 0.5, 0.12);
    this.head = scene.add.container(0, -25);
    const h = img('head_' + c.id, 0, 0);
    this.eyes = img('eyes_open', 2, -1);
    this.brows = img('brows_calm', 2, -6.5);
    this.mouth = img('mouth_smile', 2, 6.5);
    this.head.add([h, this.eyes, this.brows, this.mouth]);
    if (c.extra === 'glasses') this.head.add(img('glasses', 2, -1));
    if (c.extra === 'mustache') { this.stache = img(c.id === 'grandpa' ? 'mustache_white' : 'mustache', 2, 4); this.head.add(this.stache); }
    if (c.id === 'grandpa') { this.stache = img('mustache_white', 2, 4); this.head.add(this.stache); }
    this.sweat = img('sweat', 11, -6).setVisible(false); this.head.add(this.sweat);
    this.root = scene.add.container(0, 0, [this.armBack, this.torso, this.armFront, this.head]).setScale(scale || 1).setDepth(depth || 10);
    this.blinkT = 1 + Math.random() * 3; this.t = Math.random() * 10; this.mood = 'calm'; this.forced = null;
  }
  // Pick a face from fear (0..1) or a forced mood ('scream', 'dizzy', 'happy', 'shout', 'grin').
  setMood(fear, airborne) {
    let m = this.forced;
    if (!m) m = fear < 0.25 ? 'calm' : fear < 0.5 ? 'uneasy' : fear < 0.78 ? 'nervous' : 'panic';
    if (!this.forced && airborne && fear > 0.35) m = 'wheee';
    if (m === this.mood) return;
    this.mood = m;
    const F = {
      calm: ['eyes_open', 'brows_calm', 'mouth_smile'], uneasy: ['eyes_open', 'brows_worried', 'mouth_flat'],
      nervous: ['eyes_wide', 'brows_worried', 'mouth_wobbly'], panic: ['eyes_wide', 'brows_scared', 'mouth_o'],
      wheee: ['eyes_wide', 'brows_scared', 'mouth_o'], scream: ['eyes_wide', 'brows_scared', 'mouth_scream'],
      dizzy: ['eyes_dizzy', 'brows_worried', 'mouth_wobbly'], happy: ['eyes_happy', 'brows_calm', 'mouth_grin'],
      shout: ['eyes_open', 'brows_angry', 'mouth_scream'], grin: ['eyes_open', 'brows_calm', 'mouth_grin'],
      focus: ['eyes_open', 'brows_angry', 'mouth_flat']
    }[m];
    this.eyes.setTexture(F[0]); this.brows.setTexture(F[1]); this.mouth.setTexture(F[2]);
    this.sweat.setVisible(m === 'nervous' || m === 'panic');
  }
  update(dt, fear) {
    this.t += dt;
    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0 && (this.mood === 'calm' || this.mood === 'uneasy' || this.mood === 'grin' || this.mood === 'focus')) {
      this.eyes.setTexture('eyes_closed');
      if (this.blinkT < -0.12) { this.blinkT = 2 + Math.random() * 3; this.eyes.setTexture('eyes_open'); }
    }
    const f = fear || 0;
    // arms: relaxed -> flailing as fear rises
    const flail = f > 0.75 || this.mood === 'scream' || this.mood === 'wheee' || this.mood === 'happy';
    const wave = Math.sin(this.t * (flail ? 22 : 3)) * (flail ? 0.5 : 0.06);
    this.armFront.rotation = Phaser.Math.Linear(this.armFront.rotation, flail ? Math.PI * 0.9 + wave : -0.25 + wave, 0.25);
    this.armBack.rotation = Phaser.Math.Linear(this.armBack.rotation, flail ? -Math.PI * 0.9 - wave : 0.25 - wave, 0.25);
    // head bob + shake when scared
    const shake = f > 0.6 ? (Math.random() - 0.5) * f * 1.6 : 0;
    this.head.x = shake; this.head.y = -25 + Math.sin(this.t * 4) * 0.4;
    if (this.sweat.visible) this.sweat.y = -6 + ((this.t * 14) % 8);
  }
  destroy() { this.root.destroy(); }
};

// ---------------- Ragdoll: built when a passenger leaps out ----------------
RR.Ragdoll = class {
  constructor(scene, cast, x, y, angle, vel) {
    const M = Phaser.Physics.Matter.Matter, w = scene.matter.world, s = 1 / RR.R * 0.85;
    this.scene = scene; this.M = M;
    const g = M.Body.nextGroup(true), f = { group: g };
    const opts = (d) => ({ collisionFilter: f, friction: 0.6, frictionAir: 0.01, restitution: 0.25, density: d, label: 'ragdoll' });
    const torso = M.Bodies.rectangle(x, y, 14, 15, opts(0.0012));
    const head = M.Bodies.circle(x, y - 18, 9, opts(0.0008));
    const armL = M.Bodies.rectangle(x - 9, y - 2, 4.5, 11, opts(0.0005));
    const armR = M.Bodies.rectangle(x + 9, y - 2, 4.5, 11, opts(0.0005));
    const legL = M.Bodies.rectangle(x - 4, y + 15, 5, 13, opts(0.0006));
    const legR = M.Bodies.rectangle(x + 4, y + 15, 5, 13, opts(0.0006));
    this.parts = [torso, head, armL, armR, legL, legR];
    this.parts.forEach(b => w.add(b));
    const joint = (a, pa, b, pb) => { const c = M.Constraint.create({ bodyA: a, pointA: pa, bodyB: b, pointB: pb, length: 0, stiffness: 0.85, damping: 0.1 }); w.add(c); return c; };
    this.joints = [
      joint(torso, { x: 0, y: -8 }, head, { x: 0, y: 9 }),
      joint(torso, { x: -7, y: -6 }, armL, { x: 0, y: -5 }), joint(torso, { x: 7, y: -6 }, armR, { x: 0, y: -5 }),
      joint(torso, { x: -4, y: 7 }, legL, { x: 0, y: -6 }), joint(torso, { x: 4, y: 7 }, legR, { x: 0, y: -6 })
    ];
    this.parts.forEach(b => { M.Body.setVelocity(b, vel); });
    M.Body.setAngularVelocity(torso, (Math.random() - 0.5) * 0.4);
    M.Body.setAngularVelocity(head, (Math.random() - 0.5) * 0.6);
    // sprites
    const img = (key) => scene.add.image(x, y, key).setScale(s).setDepth(13);
    this.sprites = [img('torso_' + cast.id), null, img('arm_' + cast.id), img('arm_' + cast.id), img('leg_' + cast.id), img('leg_' + cast.id)];
    const hs = 1 / RR.R;
    const hc = scene.add.container(x, y, [
      scene.add.image(0, 0, 'head_' + cast.id).setScale(hs),
      this.eyes = scene.add.image(2, -1, 'eyes_wide').setScale(hs),
      scene.add.image(2, -6.5, 'brows_scared').setScale(hs),
      this.mouth = scene.add.image(2, 6.5, 'mouth_scream').setScale(hs)
    ]).setScale(0.85).setDepth(14);
    if (cast.extra === 'glasses') hc.add(scene.add.image(2, -1, 'glasses').setScale(hs));
    this.sprites[1] = hc;
    this.cast = cast; this.age = 0; this.landed = false;
  }
  sync(dt) {
    this.age += dt;
    this.parts.forEach((b, i) => { const sp = this.sprites[i]; sp.setPosition(b.position.x, b.position.y).setRotation(b.angle); });
    if (!this.landed && this.age > 0.4 && this.parts[0].speed < 1.5) { this.landed = true; this.eyes.setTexture('eyes_dizzy'); this.mouth.setTexture('mouth_wobbly'); }
  }
  get pos() { return this.parts[0].position; }
  destroy() {
    const w = this.scene.matter.world;
    this.joints.forEach(j => w.remove(j)); this.parts.forEach(b => w.remove(b)); this.sprites.forEach(s => s.destroy());
  }
};

// ---------------- The vehicle ----------------
RR.Vehicle = class {
  constructor(scene, x, y, opts) {
    this.scene = scene;
    const M = Phaser.Physics.Matter.Matter; this.M = M;
    const T = RR.TUNING;
    const group = M.Body.nextGroup(true); this.group = group;
    const filt = { group };
    const base = M.Bodies.rectangle(x - 2, y + 17, 108, 22, { label: 'base', density: 0.0042, chamfer: { radius: 8 } });
    const nose = M.Bodies.rectangle(x + 41, y + 5, 26, 30, { label: 'nose', density: 0.002, chamfer: { radius: 6 } });
    const canopy = M.Bodies.rectangle(x - 10, y - 16, 80, 40, { label: 'canopy', density: 0.0005, chamfer: { radius: 10 } });
    const rack = M.Bodies.rectangle(x - 10, y - 39, 64, 6, { label: 'rack', density: 0.0004 });
    this.chassis = M.Body.create({ parts: [base, nose, canopy, rack], collisionFilter: filt, friction: 0.6, frictionAir: 0.005, label: 'chassis' });
    this.spriteOffset = { x: x - this.chassis.position.x, y: y - this.chassis.position.y };
    const wheelOpts = { label: 'wheel', density: 0.003, friction: T.wheelFriction, frictionStatic: 4, restitution: 0.05, collisionFilter: filt };
    this.wheels = [M.Bodies.circle(x - 34, y + 28, 17, Object.assign({}, wheelOpts)), M.Bodies.circle(x + 40, y + 28, 17, Object.assign({}, wheelOpts))];
    this.wheels.forEach(w => { w.grounded = false; });
    const world = scene.matter.world;
    world.add(this.chassis); this.wheels.forEach(w => world.add(w));
    this.axles = this.wheels.map(w => M.Constraint.create({
      bodyA: this.chassis, pointA: { x: w.position.x - this.chassis.position.x, y: w.position.y - this.chassis.position.y },
      bodyB: w, pointB: { x: 0, y: 0 }, length: 0, stiffness: 0.32, damping: 0.14
    }));
    this.axles.forEach(c => world.add(c));

    // ---- visuals ----
    const skin = RR.Save.data.skin || 'classic', s = 1 / RR.R;
    this.backSprite = scene.add.image(x, y, 'rk_back_' + skin).setScale(s).setDepth(9);
    this.frontSprite = scene.add.image(x, y, 'rk_front_' + skin).setScale(s).setDepth(11);
    this.wheelSprites = this.wheels.map(() => scene.add.image(x, y, 'wheel').setScale(s).setDepth(12));
    this.driver = new RR.Character(scene, 'driver', 0.78, 10);
    this.driverSeat = { x: 33, y: 2 };

    // ---- passengers ----
    const n = opts.passengers || 1;
    const seatX = n === 1 ? [-26] : n === 2 ? [-36, -12] : [-42, -24, -6];
    const pool = Phaser.Utils.Array.Shuffle(['auntie', 'student', 'grandpa', 'tourist', 'office']);
    this.passengers = [];
    for (let i = 0; i < n; i++) this.addPassenger({ x: seatX[i], y: 3 }, pool[i % pool.length], false, 0.86);
    if (opts.roof) this.addPassenger({ x: -12, y: -52 }, 'uncle', true, 0.82);

    this.prevVel = { x: 0, y: 0 }; this.lastJolt = 0;
    this.graceFrames = 50; this.airTime = 0; this.wasAir = false; this.squash = 0; this.t = 0;
    this.exhaustT = 0;
  }

  addPassenger(seat, castId, roof, scale) {
    const ch = new RR.Character(this.scene, castId, scale, roof ? 12.5 : 10);
    this.passengers.push({ seat, ch, roof, seated: true, fear: 0, grip: 0.9 + Math.random() * 0.2, ragdoll: null, cast: ch.cast });
  }

  get aboard() { return this.passengers.filter(p => p.seated).length; }
  get lost() { return this.passengers.filter(p => !p.seated).length; }
  get speed() { return Math.hypot(this.chassis.velocity.x, this.chassis.velocity.y); }
  get airborne() { return !this.wheels.some(w => w.grounded); }
  get angle() { return Phaser.Math.Angle.Wrap(this.chassis.angle); }
  get maxFear() { return Math.max(0, ...this.passengers.filter(p => p.seated).map(p => p.fear)); }

  local(ox, oy) {
    const c = this.chassis, cos = Math.cos(c.angle), sin = Math.sin(c.angle);
    const x = this.spriteOffset.x + ox, y = this.spriteOffset.y + oy;
    return { x: c.position.x + x * cos - y * sin, y: c.position.y + x * sin + y * cos };
  }

  eject(p, reason) {
    if (!p.seated) return;
    p.seated = false;
    const c = this.chassis, pos = this.local(p.seat.x, p.seat.y - 12);
    p.ch.destroy();
    p.ragdoll = new RR.Ragdoll(this.scene, p.cast, pos.x, pos.y, c.angle, { x: c.velocity.x * 0.7 - 1.5 - Math.random() * 2, y: -7 - Math.random() * 3 });
    this.scene.events.emit('passenger-lost', p, reason);
  }

  // input: { gas, brake, lean }  lean: -1 back, +1 forward
  update(input, inSlip, dt) {
    const M = this.M, T = RR.TUNING, c = this.chassis;
    this.t += dt;
    this.wheels.forEach(w => { w.friction = inSlip ? T.slipFriction : T.wheelFriction; });
    this.wheels.forEach(w => {
      let av = w.angularVelocity;
      if (input.gas) av = Math.min(av + T.wheelAccel, T.maxWheelSpin);
      else if (input.brake) { if (av > 0.02) av *= 0.82; else av = Math.max(av - T.wheelAccel * 0.6, -T.reverseSpin); }
      else av *= 0.985;
      M.Body.setAngularVelocity(w, av);
    });
    const grounded = this.wheels.some(w => w.grounded);
    if (grounded && (input.gas || input.brake)) {
      const mass = c.mass + this.wheels[0].mass + this.wheels[1].mass;
      const fwd = c.velocity.x * Math.cos(c.angle) + c.velocity.y * Math.sin(c.angle);
      const grip = inSlip ? 0.55 : 1;
      let dir = 0;
      if (input.gas && fwd < T.maxWheelSpin * 17) dir = 1;
      else if (input.brake && fwd > -T.reverseSpin * 17) dir = fwd > 0.3 ? -1.4 : -0.6;
      if (dir) M.Body.applyForce(c, c.position, { x: Math.cos(c.angle) * mass * T.driveForce * dir * grip, y: Math.sin(c.angle) * mass * T.driveForce * dir * grip });
    }
    let lean = input.lean || 0;
    const air = !grounded;
    if (air && !lean) lean = input.gas ? -1 : (input.brake ? 1 : 0);
    if (lean) M.Body.setAngularVelocity(c, Phaser.Math.Clamp(c.angularVelocity + lean * (air ? T.airLean : T.groundLean), -T.maxLeanSpeed, T.maxLeanSpeed));

    // ---- jolt, airtime, landing ----
    const dvx = c.velocity.x - this.prevVel.x, dvy = c.velocity.y - this.prevVel.y;
    const jolt = Math.hypot(dvx, dvy); this.lastJolt = jolt;
    this.prevVel = { x: c.velocity.x, y: c.velocity.y };
    const ang = Math.abs(this.angle);
    let landed = null;
    if (air) this.airTime += dt;
    else {
      if (this.wasAir && this.airTime > 0.35) {
        landed = { air: this.airTime, smooth: ang < 0.26, jolt };
        this.squash = Math.min(1, 0.4 + jolt * 0.08);
        this.smoothGrace = 24;
      }
      this.airTime = 0;
    }
    this.wasAir = air;
    this.squash *= 0.86;
    if (this.smoothGrace > 0) this.smoothGrace--;

    // ---- fear ----
    const events = { landed, jolt };
    if (this.graceFrames > 0) { this.graceFrames--; }
    else this.passengers.forEach(p => {
      if (!p.seated) return;
      const mult = (p.roof ? T.roofMult : 1) / p.grip * (this.fearScale || 1);
      let df = 0;
      // around a landing, the landing quality (angle) decides the scare, not the raw impact
      const nearLanding = !!landed || this.smoothGrace > 0;
      if (jolt > T.fearJoltStart) df += Math.min(nearLanding ? 0.05 : 0.28, Math.pow(jolt - T.fearJoltStart, 1.3) * T.fearJolt) * mult;
      if (landed && !landed.smooth) df += Math.min(0.45, (ang - 0.2) * 1.3 + 0.12) * mult;
      if (air && this.airTime > 0.15) df += T.fearAir * dt * mult;
      if (ang > 0.45) df += (ang - 0.45) * T.fearTilt * dt * mult;
      if (this.speed > T.fearSpeedAt) df += T.fearSpeed * dt * mult;
      if (inSlip && !air && this.speed > T.skidAt) df += T.fearSkid * dt * mult; // skidding on a wet road
      if (df < 0.0005 && !air && ang < 0.3) df -= T.calm * dt;
      if (landed && landed.smooth) df -= T.smoothBonus;
      p.fear = Phaser.Math.Clamp(p.fear + df, 0, 1.05);
      if (jolt > T.crashJolt) this.eject(p, 'crash');
      else if (ang > (p.roof ? T.roofTipAngle : T.seatTipAngle)) this.eject(p, 'tilt');
      else if (p.fear >= 1) this.eject(p, 'fear');
    });
    // expressions
    this.passengers.forEach(p => { if (p.seated) { p.ch.setMood(p.fear, air); p.ch.update(dt, p.fear); } });
    const df = this.maxFear;
    // driver: grinning normally, focused when passengers get nervous, panicking in big air
    if (!this.driver.forced) this.driver.setMood(air && this.airTime > 0.3 ? 0.8 : (df > 0.6 ? 0.3 : 0), false);
    else this.driver.setMood(0, false);
    if (this.driver.mood === 'calm' && !this.driver.forced) { this.driver.mouth.setTexture('mouth_grin'); }
    this.driver.update(dt, air && this.airTime > 0.3 ? 0.8 : 0);
    // driver arms on the handlebar
    if (!air) { this.driver.armFront.rotation = -1.15 + Math.sin(this.t * 20) * (input.gas ? 0.05 : 0); this.driver.armBack.rotation = -1.0; }
    return events;
  }

  sync() {
    const c = this.chassis, a = c.angle;
    const p = this.local(0, 0);
    const sq = this.squash;
    [this.backSprite, this.frontSprite].forEach(s => s.setPosition(p.x, p.y + sq * 2).setRotation(a).setScale(1 / RR.R * (1 + sq * 0.05), 1 / RR.R * (1 - sq * 0.08)));
    this.wheels.forEach((w, i) => this.wheelSprites[i].setPosition(w.position.x, w.position.y).setRotation(w.angle));
    const d = this.local(this.driverSeat.x, this.driverSeat.y + sq * 2);
    this.driver.root.setPosition(d.x, d.y).setRotation(a);
    this.passengers.forEach(pp => {
      if (pp.seated) {
        const sp = this.local(pp.seat.x, pp.seat.y + sq * 2);
        const bounce = pp.fear > 0.5 ? Math.sin(this.t * 30 + pp.seat.x) * pp.fear : 0;
        pp.ch.root.setPosition(sp.x, sp.y + bounce).setRotation(a + Math.sin(this.t * 3 + pp.seat.x) * 0.03);
      } else if (pp.ragdoll) pp.ragdoll.sync(1 / 60);
    });
  }

  destroy() {
    const world = this.scene.matter.world;
    this.axles.forEach(a => world.remove(a)); world.remove(this.chassis); this.wheels.forEach(w => world.remove(w));
    this.passengers.forEach(p => { if (p.ragdoll) p.ragdoll.destroy(); else p.ch.destroy(); });
    this.driver.destroy(); this.backSprite.destroy(); this.frontSprite.destroy(); this.wheelSprites.forEach(s => s.destroy());
  }
};
