// Missions: a timed "shift" of taxi fares with rider personalities, plus chaos combos and stunt bonuses.
import * as THREE from 'three';
import { Bean, makeRagdollBody } from './bean.js';
import { CITY } from './world.js';

const RIDERS = [
  { type: 'nervous', label: 'Nervous', icon: '😰', hat: 'bald', shirt: 0xf4f1e8, says: ['Gently please!', 'Is this safe?', 'My heart!'] },
  { type: 'nervous', label: 'Nervous', icon: '😰', hat: 'bun', shirt: 0xff5d9e, says: ['Slowly, beta!', 'Watch the cow!', 'Mind the bumps!'] },
  { type: 'thrill', label: 'Thrill seeker', icon: '🤩', hat: 'headphones', shirt: 0x4e8cff, says: ['FASTER!', 'Do a jump!', 'Boring!!'] },
  { type: 'thrill', label: 'Thrill seeker', icon: '🤩', hat: 'spiky', shirt: 0x9b5de5, says: ['Send it!', 'Drift it!', 'WOOO!'] },
  { type: 'rush', label: 'In a hurry', icon: '⏱️', hat: 'cap', shirt: 0x59607a, says: ['I am SO late!', 'Shortcut!', 'Go go go!'] },
  { type: 'tourist', label: 'Tourist', icon: '📸', hat: 'sunhat', shirt: 0xff6b3d, says: ['Ooh, a fountain!', 'Is that a cow?', 'Photo stop!'] }
];

export class Missions {
  constructor(scene, physics, mats, world, car, crowd, fx, events, save) {
    Object.assign(this, { scene, physics, mats, world, car, crowd, fx, events, save });
    this.active = false; this.fares = []; this.rider = null; this.dest = null;
    // marker: glowing beam + bouncing ring
    this.beamMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.35, depthWrite: false });
    this.destMat = new THREE.MeshBasicMaterial({ color: 0x17b890, transparent: true, opacity: 0.4, depthWrite: false });
    // arrow above the car pointing at the target
    const ag = new THREE.ConeGeometry(0.45, 1.2, 4); ag.rotateX(Math.PI / 2);
    this.arrow = new THREE.Mesh(ag, new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x8a6a00, emissiveIntensity: 0.6 }));
    this.arrow.visible = false; scene.add(this.arrow);
    this.combo = 0; this.comboT = 0; this.drift = 0; this.lastAir = 0;
  }
  // ---------- shift ----------
  startShift(mode) {
    this.mode = mode; this.active = true; this.time = mode === 'free' ? Infinity : mode === 'rush' ? 150 : 240; this.cash = 0; this.faresDone = 0; this.faresLost = 0;
    this.bestCombo = 0; this.chaosTotal = 0; this.airBest = 0; this.oops = 0;
    this.fares.forEach(f => this.removeFare(f)); this.fares = [];
    if (this.rider) this.dropRider(false);
    for (let i = 0; i < 3; i++) this.spawnFare();
    this.save.data.stats.shifts++;
    this.events.emit('toast', mode === 'free' ? 'Free roam: drive anywhere, pick up fares when you like.' : mode === 'rush' ? 'Rush hour! 2 and a half minutes, grumpy riders, double fees, 1.5x pay.' : 'Your shift starts! Pick up passengers (yellow beams) and drop them off. 4 minutes!');
  }
  endShift(quit) {
    if (!this.active) return; this.active = false;
    if (this.rider) this.dropRider(false);
    const total = Math.round(this.cash);
    const d = this.save.data; d.cash += total; const key = this.mode === 'rush' ? 'bestRush' : 'best'; const isBest = this.mode !== 'free' && total > (d[key] || 0); if (isBest) d[key] = total; d.bestFares = Math.max(d.bestFares, this.faresDone);
    d.stats.fares += this.faresDone; this.save.save();
    this.events.emit('shift-over', { cash: total, fares: this.faresDone, lost: this.faresLost, combo: this.bestCombo, air: this.airBest, chaos: this.chaosTotal, oops: this.oops, isBest, best: d[key] || 0, wallet: d.cash, quit: !!quit, mode: this.mode });
  }
  target() { return this.rider ? this.dest : this.nearestFare(); }
  nearestFare() {
    const p = this.car.chassis.position; let best = null, bd = 1e9;
    this.fares.forEach(f => { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; best = f; } });
    return best;
  }
  randomSpot(minDist) {
    const p = this.car.chassis.position;
    for (let k = 0; k < 50; k++) {
      const loop = this.world.sidewalkLoops[Math.floor(Math.random() * this.world.sidewalkLoops.length)];
      const side = Math.floor(Math.random() * 4), u = 0.2 + Math.random() * 0.6;
      const x = side < 2 ? loop.x0 + (loop.x1 - loop.x0) * u : (side === 2 ? loop.x0 - 1 : loop.x1 + 1);
      const z = side >= 2 ? loop.z0 + (loop.z1 - loop.z0) * u : (side === 0 ? loop.z0 - 1 : loop.z1 + 1);
      if (Math.hypot(x - p.x, z - p.z) > (minDist || 0)) return { x, z };
    }
    return { x: CITY.SIZE / 2, z: CITY.SIZE / 2 };
  }
  makeBeam(x, z, mat) {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 20, 1, true), mat); beam.position.y = 20; g.add(beam);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: mat.color })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
    g.position.set(x, 0, z); g.ring = ring; this.scene.add(g); return g;
  }
  spawnFare() {
    const spot = this.randomSpot(60), kind = RIDERS[Math.floor(Math.random() * RIDERS.length)];
    const bean = new Bean({ hat: kind.hat, shirt: kind.shirt });
    bean.root.position.set(spot.x, 0.2, spot.z); this.scene.add(bean.root);
    const f = { x: spot.x, z: spot.z, kind, bean, beam: this.makeBeam(spot.x, spot.z, this.beamMat), t: Math.random() * 3 };
    this.fares.push(f);
  }
  removeFare(f) { this.scene.remove(f.beam); if (f.bean && f.bean.root.parent === this.scene) this.scene.remove(f.bean.root); }
  pickUp(f) {
    this.fares = this.fares.filter(x => x !== f); this.scene.remove(f.beam);
    this.scene.remove(f.bean.root); this.car.addPassenger(f.bean);
    const dest = this.randomSpot(140);
    const dist = Math.hypot(dest.x - f.x, dest.z - f.z);
    this.rider = { bean: f.bean, kind: f.kind, mood: 0.75, start: performance.now(), timeLeft: Math.round(dist / (f.kind.type === 'rush' ? 13 : 10.5) + 10), timeMax: 0, dist, sayT: 2, tips: 0 };
    this.rider.timeMax = this.rider.timeLeft;
    this.dest = { x: dest.x, z: dest.z, beam: this.makeBeam(dest.x, dest.z, this.destMat) };
    this.events.emit('sfx', 'pickup');
    this.say(Phaser_pick(f.kind.says));
    this.events.emit('rider', this.rider);
    this.spawnFare();
  }
  say(msg) { const p = this.car.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)); this.events.emit('popup', p, msg, '#ffffff'); }
  dropRider(success) {
    const r = this.rider; if (!r) return;
    this.scene.remove(this.dest.beam);
    this.car.removePassenger(r.bean);
    if (success) {
      const rushPay = this.mode === 'rush' ? 1.5 : 1;
      const base = (25 + r.dist / 8) * rushPay, timeBonus = Math.max(0, r.timeLeft) * 1.5, moodBonus = r.mood * 30 + r.tips;
      const pay = Math.round(base + timeBonus + moodBonus);
      this.cash += pay; this.faresDone++;
      const p = this.car.mesh.position.clone();
      r.bean.root.position.set(p.x + 2, 0.2, p.z); this.scene.add(r.bean.root);
      r.bean.setMood('happy'); r.dancing = 2.2; this.leaving = r.bean; this.leavingT = 2.2;
      this.fx.confetti(p); this.fx.cash(p);
      this.events.emit('popup', p.clone().add(new THREE.Vector3(0, 4, 0)), '+$' + pay + (r.mood > 0.8 ? '  ★ GREAT RIDE' : ''), '#7CFC00');
      this.events.emit('sfx', 'cash'); this.events.emit('fare-done', pay, r);
    } else {
      this.faresLost++;
    }
    this.rider = null; this.dest = null; this.events.emit('rider', null);
  }
  bail(reason) {
    // the rider jumps out of the moving tuk-tuk as a tumbling ragdoll
    const r = this.rider; const c = this.car.chassis;
    this.scene.remove(this.dest.beam); this.car.removePassenger(r.bean);
    const p = c.position; r.bean.root.position.set(p.x, p.y + 1, p.z); this.scene.add(r.bean.root);
    const body = makeRagdollBody(this.physics, this.mats, { x: p.x - this.car.forward.x * 1.5, y: p.y + 1.4, z: p.z - this.car.forward.z * 1.5 }, { x: c.velocity.x * 0.6 + (Math.random() - 0.5) * 4, y: 7, z: c.velocity.z * 0.6 + (Math.random() - 0.5) * 4 });
    r.bean.setMood('scared'); this.bailing = { bean: r.bean, body, t: 0 };
    this.events.emit('popup', new THREE.Vector3(p.x, p.y + 3.5, p.z), reason === 'bored' ? 'BORING! I\'M OUT!' : 'I\'M WALKING!!', '#ff8a80');
    this.events.emit('sfx', 'scream', 420); this.events.emit('shake', 0.3);
    this.faresLost++; this.rider = null; this.dest = null; this.events.emit('rider', null);
  }
  // ---------- scoring hooks ----------
  chaos(points, kind, pos) {
    if (!this.active) return;
    this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 2.5;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 3)), gain = Math.round(points * 0.4 * mult);
    this.cash += gain; this.chaosTotal += points; this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo >= 3) this.events.emit('combo', this.combo, mult);
    if (pos) this.events.emit('popup', new THREE.Vector3(pos.x, pos.y + 2.2, pos.z), '+$' + gain, mult > 1 ? '#ff9f1c' : '#ffd23f');
    this.save.stat('chaos');
    if (this.rider) { if (this.rider.kind.type === 'thrill') this.rider.mood = Math.min(1, this.rider.mood + 0.05); if (this.rider.kind.type === 'nervous') this.rider.mood -= 0.06; }
  }
  bump(rel) { if (this.rider) { const k = this.rider.kind.type; this.rider.mood -= (k === 'nervous' ? 0.025 : k === 'thrill' ? -0.01 : 0.012) * rel; if (rel > 8) this.say(k === 'thrill' ? 'HAHA AGAIN!' : 'OUCH!'); } }
  // ---------- per frame ----------
  update(dt, t, inp) {
    const car = this.car, cp = car.chassis.position;
    // markers animate
    this.fares.forEach(f => { f.t += dt; f.beam.ring.scale.setScalar(1 + Math.sin(f.t * 4) * 0.08); f.bean.animate(dt, 'wave', 0); f.bean.root.lookAt(cp.x, 0.2, cp.z); f.bean.setMood('calm'); });
    if (this.dest) this.dest.beam.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.1);
    if (this.leaving) { this.leavingT -= dt; this.leaving.animate(dt, 'dance', 0); if (this.leavingT < 0) { this.scene.remove(this.leaving.root); this.leaving = null; } }
    if (this.bailing) {
      const b = this.bailing; b.t += dt; b.bean.root.position.copy(b.body.position); b.bean.root.quaternion.copy(b.body.quaternion); b.bean.animate(dt, 'flail', 0);
      if (b.t > 3) { this.physics.removeBody(b.body); this.scene.remove(b.bean.root); this.bailing = null; }
    }
    // the rider in the back seat reacts
    if (this.rider) {
      const r = this.rider, k = r.kind.type;
      r.bean.animate(dt, r.mood < 0.35 ? 'flail' : (car.airT > 0.4 ? 'flail' : 'sit'), 0);
      r.bean.setMood(car.airT > 0.4 ? 'wheee' : r.mood < 0.35 ? 'scared' : r.mood > 0.8 ? 'happy' : 'calm');
      if (this.active) r.timeLeft -= dt;
      const before = r.mood;
      if (k === 'nervous') { if (car.airT > 0.3) r.mood -= dt * 0.25; if (car.speed > 22) r.mood -= dt * 0.04; if (car.drifting) r.mood -= dt * 0.08; if (car.speed < 16 && car.grounded) r.mood += dt * 0.012; }
      if (k === 'thrill') { if (car.speed < 10) r.mood -= dt * 0.045; if (car.airT > 0.3) r.mood += dt * 0.25; if (car.drifting) r.mood += dt * 0.12; if (car.boosting) r.mood += dt * 0.05; if (car.airT > 0.3 || car.drifting) r.tips += dt * 6; }
      if (k === 'rush') { if (car.speed < 8) r.mood -= dt * 0.03; else r.mood += dt * 0.01; }
      if (k === 'tourist') { if (car.speed < 18) r.mood += dt * 0.01; if (car.airT > 0.5) r.mood -= dt * 0.12; }
      if (this.mode === 'rush' && r.mood < before) r.mood = before - (before - r.mood) * 1.8;
      r.mood = Math.max(0, Math.min(1, r.mood));
      r.sayT -= dt; if (r.sayT < 0) { r.sayT = 6 + Math.random() * 5; this.say(Phaser_pick(r.kind.says)); }
      if (r.mood <= 0) this.bail(k === 'thrill' || k === 'rush' ? 'bored' : 'scared');
      else if (r.timeLeft < -15) this.bail('bored');
      else if (Math.hypot(this.dest.x - cp.x, this.dest.z - cp.z) < 4.5 && car.speed < 4) this.dropRider(true);
    } else if (this.active) {
      const f = this.fares.find(f => Math.hypot(f.x - cp.x, f.z - cp.z) < 4.5);
      if (f && car.speed < 4.5) this.pickUp(f);
    }
    // stunts: air time and drifts pay
    if (this.active) {
      if (car.airT > 0) this.lastAir = car.airT;
      else if (this.lastAir > 0.9) { const bonus = Math.round(this.lastAir * 12); this.cash += bonus; this.airBest = Math.max(this.airBest, this.lastAir); this.events.emit('popup', car.mesh.position.clone().add(new THREE.Vector3(0, 3, 0)), 'BIG AIR! +$' + bonus, '#4ecdc4'); this.events.emit('sfx', 'cash'); this.save.stat('air'); this.lastAir = 0; }
      else this.lastAir = 0;
      if (car.drifting && car.grounded) this.drift += dt; else if (this.drift > 0) { if (this.drift > 1.2) { const bonus = Math.round(this.drift * 6); this.cash += bonus; this.events.emit('popup', car.mesh.position.clone().add(new THREE.Vector3(0, 3, 0)), 'DRIFT! +$' + bonus, '#ff9f1c'); } this.drift = 0; }
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
      if (this.time !== Infinity) { this.time -= dt; if (this.time <= 0) { this.time = 0; this.endShift(false); } }
    }
    // arrow to target
    const tgt = this.target();
    this.arrow.visible = this.active && !!tgt;
    if (tgt) {
      this.arrow.position.set(cp.x, cp.y + 3.4 + Math.sin(t * 4) * 0.12, cp.z);
      this.arrow.lookAt(tgt.x, cp.y + 3.4, tgt.z);
      this.arrow.material.color.setHex(this.rider ? 0x17b890 : 0xffd23f);
    }
  }
  // a pedestrian got bumped: family friendly game, so it costs you
  oopsFee(p) { if (!this.active) return; const fee = this.mode === 'rush' ? 10 : 5; this.cash = Math.max(0, this.cash - fee); this.oops++; this.events.emit('popup', p.pos.clone().add(new THREE.Vector3(0, 3.8, 0)), '-$' + fee + ' SORRY FEE', '#ff8a80'); if (this.rider && this.rider.kind.type !== 'thrill') this.rider.mood -= 0.12; }
}
function Phaser_pick(a) { return a[Math.floor(Math.random() * a.length)]; }
