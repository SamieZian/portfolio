// Pedestrians: walk the sidewalks, panic when you speed at them, dive when you honk, tumble when hit.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Bean, makeRagdollBody } from './bean.js';
import { rng } from './world.js';

export class Crowd {
  constructor(scene, physics, mats, world, count, events) {
    this.scene = scene; this.physics = physics; this.mats = mats; this.events = events;
    const R = rng(777);
    this.list = [];
    for (let i = 0; i < count; i++) {
      const loop = world.sidewalkLoops[Math.floor(R() * world.sidewalkLoops.length)];
      const bean = new Bean({ rand: R });
      const p = { bean, loop, u: R(), dir: R() < 0.5 ? 1 : -1, state: 'walk', t: 0, speed: 1.1 + R() * 0.5, pos: new THREE.Vector3(), body: null, heading: 0 };
      this.place(p); scene.add(bean.root); this.list.push(p);
    }
  }
  // position along a rectangle loop, u in [0,1)
  loopPoint(loop, u) {
    const w = loop.x1 - loop.x0, d = loop.z1 - loop.z0, per = 2 * (w + d); let s = ((u % 1) + 1) % 1 * per;
    if (s < w) return [loop.x0 + s, loop.z0]; s -= w;
    if (s < d) return [loop.x1, loop.z0 + s]; s -= d;
    if (s < w) return [loop.x1 - s, loop.z1]; s -= w;
    return [loop.x0, loop.z1 - s];
  }
  place(p) { const [x, z] = this.loopPoint(p.loop, p.u); p.pos.set(x, 0.2, z); p.bean.root.position.copy(p.pos); }
  nearest(x, z, maxD, filter) {
    let best = null, bd = maxD * maxD;
    for (const p of this.list) { if (filter && !filter(p)) continue; const dx = p.pos.x - x, dz = p.pos.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  honk(car) {
    const cp = car.chassis.position;
    for (const p of this.list) {
      if (p.state !== 'walk' && p.state !== 'panic') continue;
      const dx = p.pos.x - cp.x, dz = p.pos.z - cp.z; const d = Math.hypot(dx, dz);
      if (d < 16) { p.state = 'dive'; p.t = 0; p.dive = new THREE.Vector3(dx / d, 0, dz / d); p.bean.setMood('scared'); }
    }
  }
  update(dt, car, camera) {
    const cp = car.chassis.position, cv = car.chassis.velocity, cspeed = car.speed;
    const f = car.forward;
    for (const p of this.list) {
      const b = p.bean;
      const dx = p.pos.x - cp.x, dz = p.pos.z - cp.z, dist = Math.hypot(dx, dz);
      // far away: cheap update only
      if (dist > 120) { if (p.state === 'walk') { p.u += p.dir * p.speed * dt / 220; this.place(p); } b.root.visible = dist < 160; continue; }
      b.root.visible = true;
      // collision with the tuk-tuk (oriented box test)
      if ((p.state === 'walk' || p.state === 'panic' || p.state === 'dive' || p.state === 'angry') && cspeed > 2.5) {
        const fx = f.x, fz = f.z, fl = Math.hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl;
        const along = dx * ux + dz * uz, side = -dx * uz + dz * ux;
        if (Math.abs(along) < 1.9 && Math.abs(side) < 1.1) { this.knock(p, cv, cspeed); continue; }
      }
      if (p.state === 'walk') {
        // panic if the tuk-tuk is coming fast and close
        if (dist < 10 && cspeed > 7) { p.state = 'panic'; p.t = 0; b.setMood('scared'); if (Math.random() < 0.4) this.events.emit('scream', p); }
        p.u += p.dir * p.speed * dt / (2 * ((p.loop.x1 - p.loop.x0) + (p.loop.z1 - p.loop.z0)));
        const old = p.pos.clone(); this.place(p);
        const mv = p.pos.clone().sub(old); if (mv.lengthSq() > 1e-6) p.heading = Math.atan2(mv.x, mv.z);
        b.root.rotation.y = THREE.MathUtils.lerp(b.root.rotation.y, p.heading, 0.2);
        b.setMood('calm'); b.animate(dt, 'walk', p.speed);
        if (dist < 25) b.lookAt(car.mesh.position);
      } else if (p.state === 'panic') {
        p.t += dt;
        const away = new THREE.Vector3(dx, 0, dz).normalize();
        p.pos.addScaledVector(away, 4.5 * dt); p.bean.root.position.copy(p.pos);
        p.heading = Math.atan2(away.x, away.z); b.root.rotation.y = p.heading;
        b.animate(dt, 'panic', 4.5);
        if (p.t > 2.2 && dist > 12) this.returnToLoop(p);
      } else if (p.state === 'dive') {
        p.t += dt;
        const k = Math.min(1, p.t / 0.5);
        p.pos.addScaledVector(p.dive, (1 - k) * 8 * dt); p.pos.y = 0.2 + Math.sin(k * Math.PI) * 0.8;
        b.root.position.copy(p.pos); b.root.rotation.y = Math.atan2(p.dive.x, p.dive.z); b.pivot.rotation.x = k * 1.4;
        b.animate(dt, 'flail', 0);
        if (p.t > 1.4) { b.pivot.rotation.x = 0; p.pos.y = 0.2; this.returnToLoop(p); }
      } else if (p.state === 'ragdoll') {
        p.t += dt;
        const bd = p.body;
        b.root.position.set(bd.position.x, bd.position.y, bd.position.z); b.root.quaternion.copy(bd.quaternion);
        b.animate(dt, 'flail', 0);
        if (p.t > 0.5 && bd.position.y < 0.2 && !p.landed) { p.landed = true; this.events.emit('thud', p); }
        if ((p.t > 2.2 && bd.velocity.length() < 0.6) || p.t > 6) {
          this.physics.removeBody(bd); p.body = null; p.state = 'getup'; p.t = 0; p.pos.set(bd.position.x, 0.2, bd.position.z);
          p.fromQ = b.root.quaternion.clone(); b.setMood('dizzy'); this.events.emit('dizzy', p);
        }
      } else if (p.state === 'getup') {
        p.t += dt;
        const k = Math.min(1, p.t / 0.6);
        b.root.position.set(p.pos.x, 0.2 + Math.sin(k * Math.PI) * 0.3, p.pos.z);
        b.root.quaternion.slerpQuaternions(p.fromQ, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-dx, -dz), 0)), k);
        b.animate(dt, 'idle', 0);
        if (p.t > 1.4) { p.state = 'angry'; p.t = 0; b.setMood('angry'); this.events.emit('angry', p); }
      } else if (p.state === 'angry') {
        p.t += dt; b.root.rotation.y = Math.atan2(-dx, -dz); b.animate(dt, 'angry', 0); b.lookAt(car.mesh.position);
        if (p.t > 2.2) this.returnToLoop(p);
      } else if (p.state === 'rider' || p.state === 'waiting') {
        // controlled by missions
      }
    }
  }
  knock(p, cv, cspeed) {
    p.state = 'ragdoll'; p.t = 0; p.landed = false;
    const vel = { x: cv.x * 1.15 + (Math.random() - 0.5) * 3, y: 5 + Math.min(10, cspeed * 0.45), z: cv.z * 1.15 + (Math.random() - 0.5) * 3 };
    p.body = makeRagdollBody(this.physics, this.mats, { x: p.pos.x, y: 0.4, z: p.pos.z }, vel);
    p.bean.setMood('scared');
    this.events.emit('knock', p, cspeed);
  }
  returnToLoop(p) {
    // snap the u parameter to the closest point on its loop, then walk on
    let best = 0, bd = 1e9;
    for (let k = 0; k < 64; k++) { const [x, z] = this.loopPoint(p.loop, k / 64); const d = (x - p.pos.x) ** 2 + (z - p.pos.z) ** 2; if (d < bd) { bd = d; best = k / 64; } }
    if (bd > 400) { // got thrown far: pick the nearest loop instead
      p.u = best;
    } else p.u = best;
    p.state = 'walk'; p.bean.setMood('calm'); p.bean.pivot.rotation.x = 0; p.bean.root.quaternion.identity();
  }
}
