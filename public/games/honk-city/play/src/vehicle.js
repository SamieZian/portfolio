// The player's tuk-tuk: raycast-wheel physics, drift, boost, a visible driver and passengers.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';
import { Bean } from './bean.js';

export const PAINTS = [
  { id: 'classic', name: 'Classic', body: 0x2fa84f, roof: 0xffd23f },
  { id: 'night', name: 'Night Rider', body: 0x2b2b33, roof: 0xffd23f },
  { id: 'sky', name: 'Sky Blue', body: 0x2f7fe0, roof: 0xf4f4f4 },
  { id: 'disco', name: 'Disco', body: 0x9b5de5, roof: 0xff5d9e },
  { id: 'gold', name: 'Gold', body: 0xe0b43a, roof: 0xfff1a8 }
];

export class TukTuk {
  constructor(scene, physics, mats, pos, paint) {
    this.scene = scene; this.physics = physics;
    paint = paint || PAINTS[0];
    // ---------- physics ----------
    const chassis = new CANNON.Body({ mass: 240, material: mats.car, angularDamping: 0.35, linearDamping: 0.02 });
    chassis.addShape(new CANNON.Box(new CANNON.Vec3(0.68, 0.32, 1.35)), new CANNON.Vec3(0, 0.35, 0));
    chassis.addShape(new CANNON.Box(new CANNON.Vec3(0.66, 0.08, 1.05)), new CANNON.Vec3(0, 1.65, -0.1)); // roof
    chassis.position.set(pos.x, 1.2, pos.z);
    this.chassis = chassis;
    const v = this.raycast = new CANNON.RaycastVehicle({ chassisBody: chassis, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
    const wo = {
      radius: 0.36, directionLocal: new CANNON.Vec3(0, -1, 0), suspensionStiffness: 32, suspensionRestLength: 0.32, frictionSlip: 2.4,
      dampingRelaxation: 2.4, dampingCompression: 4.2, maxSuspensionForce: 100000, rollInfluence: 0.04, axleLocal: new CANNON.Vec3(-1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(), maxSuspensionTravel: 0.32, customSlidingRotationalSpeed: -30, useCustomSlidingRotationalSpeed: true
    };
    // front pair is narrow (looks like one wheel), rear pair wide
    [[0.22, 1.05], [-0.22, 1.05], [0.62, -0.95], [-0.62, -0.95]].forEach(([x, z]) => { wo.chassisConnectionPointLocal.set(x, 0.05, z); v.addWheel(Object.assign({}, wo)); });
    v.addToWorld(physics);
    this.wheelBodies = v.wheelInfos;

    // ---------- model ----------
    const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55 }, o || {}));
    this.bodyMat = M(paint.body); this.roofMat = M(paint.roof);
    const g = this.mesh = new THREE.Group();
    const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    // side-profile extrusions give the classic auto-rickshaw silhouette
    const extrude = (pts, width, bevel) => {
      const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
      geo.translate(0, 0, -(width - bevel * 2) / 2); geo.rotateY(-Math.PI / 2); geo.computeVertexNormals(); return geo;
    };
    const curve = (cz, cy, rz, ry, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cz + Math.cos(a) * rz, cy + Math.sin(a) * ry]); } return o; };
    // hull: low tub at the back, rising cowl at the front over the single front wheel
    const hull = [[-1.32, 0.28], [0.55, 0.28], [0.72, 0.7], [1.22, 0.7], ...curve(1.12, 0.98, 0.36, 0.3, -1.2, 1.3, 6), [1.0, 1.32], [0.86, 1.32], [0.7, 0.86], [-1.32, 0.86]];
    add(extrude(hull, 1.3, 0.08), this.bodyMat, 0, 0, 0);
    add(new RoundedBoxGeometry(1.36, 0.12, 2.0, 2, 0.05), M(0x2a2a33), 0, 0.3, -0.35);              // dark skirt line
    // canopy: flat top that rolls down over the back, the shape everyone knows
    const outer = [[1.08, 1.92], [0.2, 1.98], [-0.75, 1.96], ...curve(-0.75, 1.2, 0.68, 0.76, Math.PI / 2, Math.PI * 1.08, 8)];
    const inner = outer.slice().reverse().map(([z, y]) => [z + (z < -0.7 ? 0.07 : 0), y - 0.08]);
    add(extrude(outer.concat(inner), 1.46, 0.05), this.roofMat, 0, 0, 0);
    add(new RoundedBoxGeometry(1.5, 0.1, 0.16, 2, 0.04), M(0x2a2a33), 0, 1.93, 1.06);             // canopy front lip
    add(new RoundedBoxGeometry(0.62, 0.36, 0.04, 2, 0.04), M(0x2a2a33), 0, 1.38, -1.44);           // tiny rear window
    [[0.62, -0.95], [-0.62, -0.95], [0.6, 0.9], [-0.6, 0.9]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), M(0x2a2a33), x, 1.4, z));
    const glass = add(new THREE.PlaneGeometry(1.05, 0.62), M(0xbfe6ff, { transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 1.62, 0.98, -0.12);
    glass.castShadow = false;
    // seats
    add(new RoundedBoxGeometry(1.15, 0.22, 0.6, 2, 0.1), M(0x8e2b3a), 0, 0.98, -0.72);              // rear bench
    add(new RoundedBoxGeometry(1.15, 0.62, 0.16, 2, 0.07), M(0x8e2b3a), 0, 1.3, -1.06);
    add(new RoundedBoxGeometry(0.5, 0.16, 0.42, 2, 0.07), M(0x2a2a33), 0, 0.95, 0.42);              // driver seat
    // front fender over the single wheel, headlight, mirrors
    this.headlight = add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), M(0xfff6c2, { emissive: 0xfff2a0, emissiveIntensity: 1.3 }), 0, 1.05, 1.49, Math.PI / 2);
    add(new THREE.TorusGeometry(0.15, 0.03, 6, 14), M(0xc9ccd6, { metalness: 0.5 }), 0, 1.05, 1.5);
    [0.72, -0.72].forEach(x => { add(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4), M(0x2a2a33), x * 0.9, 1.55, 1.0, 0, 0, x > 0 ? -0.6 : 0.6); add(new THREE.SphereGeometry(0.07, 8, 6), M(0xc9ccd6, { metalness: 0.6, roughness: 0.2 }), x, 1.67, 1.0); });
    [0.5, -0.5].forEach(x => add(new THREE.BoxGeometry(0.16, 0.12, 0.05), M(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: 0.6 }), x, 0.66, -1.42));
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), M(0x777777), 0.42, 0.34, -1.48, Math.PI / 2);  // exhaust
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), M(0x2a2a33), 0, 1.2, 0.78, 0.7);              // handlebar stem
    add(new THREE.BoxGeometry(0.7, 0.05, 0.05), M(0x2a2a33), 0, 1.38, 0.66);                          // handlebar
    // number plate
    const pc = document.createElement('canvas'); pc.width = 128; pc.height = 48; const px = pc.getContext('2d');
    px.fillStyle = '#ffe169'; px.fillRect(0, 0, 128, 48); px.strokeStyle = '#2a1f3d'; px.lineWidth = 6; px.strokeRect(3, 3, 122, 42);
    px.fillStyle = '#2a1f3d'; px.font = 'bold 26px Arial'; px.textAlign = 'center'; px.fillText('HONK 1', 64, 34);
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.45, 0.17), new THREE.MeshBasicMaterial({ map: pt }), 0, 0.52, -1.42, 0, Math.PI);
    // wheels: one visible front wheel, two rear
    const wg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18); wg.rotateZ(Math.PI / 2);
    const tire = M(0x22222a, { roughness: 0.9 }), hub = M(0xc9ccd6, { metalness: 0.4 });
    this.wheelMeshes = [0, 1, 2].map(() => {
      const w = new THREE.Group(); const t = new THREE.Mesh(wg, tire); t.castShadow = true; w.add(t);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10).rotateZ(Math.PI / 2), hub); w.add(h);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateZ(Math.PI / 2), M(0xffd23f)); w.add(cap);
      scene.add(w); return w;
    });
    // driver
    this.driver = new Bean({ skin: 0xa46c45, shirt: 0xc9b27c, hat: 'cap', scale: 0.82 });
    this.driver.root.position.set(0, 0.62, 0.45); g.add(this.driver.root);
    this.passengers = [];
    scene.add(g);
    this.mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });

    this.steer = 0; this.boost = 1; this.lastVel = new CANNON.Vec3(); this.jolt = 0; this.airT = 0; this.honkT = 0; this.flipT = 0;
    this.forward = new THREE.Vector3(); this.speed = 0;
  }
  setPaint(p) { this.bodyMat.color.setHex(p.body); this.roofMat.color.setHex(p.roof); }

  addPassenger(bean) {
    const seats = [[-0.32, -0.75], [0.32, -0.75]];
    const s = seats[this.passengers.length % 2];
    bean.root.position.set(s[0], 0.82, s[1]); bean.root.rotation.set(0, 0, 0);
    this.mesh.add(bean.root); this.passengers.push(bean);
  }
  removePassenger(bean) { this.mesh.remove(bean.root); this.passengers = this.passengers.filter(b => b !== bean); }

  update(dt, input) {
    const v = this.raycast, c = this.chassis;
    const q = c.quaternion, fwd = q.vmult(new CANNON.Vec3(0, 0, 1));
    this.forward.set(fwd.x, fwd.y, fwd.z);
    const vel = c.velocity, fSpeed = vel.dot(fwd);
    this.speed = vel.length(); this.fSpeed = fSpeed;
    // steering: less at high speed
    const maxSteer = 0.62 - Math.min(0.38, Math.abs(fSpeed) * 0.012);
    const target = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steer = THREE.MathUtils.lerp(this.steer, target * maxSteer, Math.min(1, dt * 8));
    v.setSteeringValue(this.steer, 0); v.setSteeringValue(this.steer, 1);
    // engine
    const boosting = input.boost && this.boost > 0.02 && input.up;
    if (boosting) this.boost = Math.max(0, this.boost - dt * 0.35); else this.boost = Math.min(1, this.boost + dt * 0.08);
    this.boosting = boosting;
    const maxF = boosting ? 2300 : 1250;
    let force = 0, brake = 0;
    if (input.up) force = fSpeed < (boosting ? 34 : 24) ? -maxF : 0;
    if (input.down) { if (fSpeed > 1.5) brake = 18; else force = fSpeed > -9 ? 700 : 0; }
    if (!input.up && !input.down) brake = 2.2;
    [2, 3].forEach(i => v.applyEngineForce(force, i));
    for (let i = 0; i < 4; i++) v.setBrake(brake, i);
    // handbrake = drift
    const slip = input.brake ? 0.85 : 2.4;
    v.wheelInfos[2].frictionSlip = v.wheelInfos[3].frictionSlip = slip;
    if (input.brake) { v.setBrake(6, 2); v.setBrake(6, 3); }
    this.drifting = input.brake && this.speed > 6;
    // air control + self righting assist
    const grounded = v.wheelInfos.some(w => w.isInContact);
    this.grounded = grounded;
    if (!grounded) { this.airT += dt; const tq = new CANNON.Vec3((input.up ? -1 : 0) + (input.down ? 1 : 0), 0, ((input.left ? 1 : 0) - (input.right ? 1 : 0)) * 0.6); c.torque.vadd(q.vmult(tq.scale(900)), c.torque); }
    else this.airT = 0;
    // jolt (for passenger fear & camera)
    const dv = vel.vsub(this.lastVel).length(); this.jolt = dv / Math.max(dt, 1e-3) / 60; this.lastVel.copy(vel);
    // upside down?
    const up = q.vmult(new CANNON.Vec3(0, 1, 0));
    this.upDot = up.y;
    if (up.y < 0.3 && this.speed < 2) this.flipT += dt; else this.flipT = 0;
    if (this.honkT > 0) this.honkT -= dt;
    // driver animation
    this.driver.setMood(!grounded && this.airT > 0.4 ? 'wheee' : this.honkT > 0 ? 'angry' : 'happy');
    this.driver.animate(dt, this.honkT > 0 ? 'angry' : 'drive', 0);
    this.driver.arms.forEach(a => { a.rotation.y = -this.steer * 0.6; });
  }
  reset(pos, heading) {
    const c = this.chassis;
    c.position.set(pos.x, 1.4, pos.z); c.velocity.set(0, 0, 0); c.angularVelocity.set(0, 0, 0);
    c.quaternion.setFromEuler(0, heading || 0, 0);
  }
  sync() {
    const c = this.chassis;
    this.mesh.position.copy(c.position); this.mesh.quaternion.copy(c.quaternion);
    const v = this.raycast;
    for (let i = 0; i < 4; i++) v.updateWheelTransform(i);
    const w = v.wheelInfos;
    // visual front wheel = average of the narrow front pair
    const f0 = w[0].worldTransform, f1 = w[1].worldTransform;
    this.wheelMeshes[0].position.set((f0.position.x + f1.position.x) / 2, (f0.position.y + f1.position.y) / 2, (f0.position.z + f1.position.z) / 2);
    this.wheelMeshes[0].quaternion.copy(f0.quaternion);
    [2, 3].forEach((wi, k) => { const t = w[wi].worldTransform; this.wheelMeshes[k + 1].position.copy(t.position); this.wheelMeshes[k + 1].quaternion.copy(t.quaternion); });
  }
}
