// Bean people: chunky, expressive, physics-tumbling citizens of Honk City.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const SKINS = [0xf2c4a0, 0xd9a37a, 0xb97a50, 0x8d5a3b, 0x6b4128, 0xf6d5bd];
const SHIRTS = [0xff5d7a, 0x4e8cff, 0x17b890, 0xffd23f, 0x9b5de5, 0xff9f1c, 0xf4f1e8, 0x2b2b3a, 0xe63946, 0x4ecdc4];
const HATS = ['none', 'cap', 'bun', 'sunhat', 'spiky', 'none', 'bald', 'headphones'];

// one shared mouth atlas: smile, grin, o, scream, flat, angry
const MOUTHS = ['smile', 'grin', 'o', 'scream', 'flat', 'wobbly'];
let mouthTex = null;
function getMouthTex() {
  if (mouthTex) return mouthTex;
  const c = document.createElement('canvas'); c.width = 64 * MOUTHS.length; c.height = 64; const x = c.getContext('2d');
  x.lineCap = 'round'; x.lineJoin = 'round';
  MOUTHS.forEach((m, i) => {
    x.save(); x.translate(i * 64 + 32, 32);
    x.strokeStyle = '#2a1f3d'; x.lineWidth = 5; x.fillStyle = '#7a2230';
    if (m === 'smile') { x.beginPath(); x.moveTo(-16, -4); x.quadraticCurveTo(0, 18, 16, -4); x.closePath(); x.fill(); x.stroke(); }
    if (m === 'grin') { x.beginPath(); x.moveTo(-20, -6); x.quadraticCurveTo(0, 22, 20, -6); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.stroke(); x.beginPath(); x.moveTo(-18, 0); x.lineTo(18, 0); x.lineWidth = 2; x.stroke(); }
    if (m === 'o') { x.beginPath(); x.ellipse(0, 2, 8, 11, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
    if (m === 'scream') { x.beginPath(); x.ellipse(0, 4, 15, 19, 0, 0, Math.PI * 2); x.fillStyle = '#5a1020'; x.fill(); x.stroke(); x.fillStyle = '#ff7b8a'; x.beginPath(); x.ellipse(0, 14, 9, 6, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.fillRect(-9, -13, 18, 5); }
    if (m === 'flat') { x.beginPath(); x.moveTo(-12, 2); x.lineTo(12, 3); x.stroke(); }
    if (m === 'wobbly') { x.beginPath(); x.moveTo(-16, 2); x.quadraticCurveTo(-8, -6, 0, 2); x.quadraticCurveTo(8, 10, 16, 2); x.stroke(); }
    x.restore();
  });
  mouthTex = new THREE.CanvasTexture(c); mouthTex.colorSpace = THREE.SRGBColorSpace;
  return mouthTex;
}

const GEO = {
  head: new THREE.SphereGeometry(0.38, 20, 14), body: new THREE.CapsuleGeometry(0.4, 0.45, 6, 16),
  eye: new THREE.SphereGeometry(0.11, 12, 10), pupil: new THREE.SphereGeometry(0.055, 8, 6), arm: new THREE.CapsuleGeometry(0.09, 0.32, 4, 8),
  hand: new THREE.SphereGeometry(0.1, 8, 6), foot: new THREE.SphereGeometry(0.14, 10, 8), brow: new THREE.BoxGeometry(0.13, 0.03, 0.03),
  mouth: new THREE.PlaneGeometry(0.26, 0.26), cap: new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), visor: new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16, 1, false, -Math.PI / 2, Math.PI),
  bun: new THREE.SphereGeometry(0.16, 10, 8), brim: new THREE.CylinderGeometry(0.62, 0.62, 0.04, 20), crown: new THREE.CylinderGeometry(0.3, 0.36, 0.28, 16),
  spike: new THREE.ConeGeometry(0.1, 0.26, 5), cup: new THREE.CylinderGeometry(0.13, 0.13, 0.12, 10), band: new THREE.TorusGeometry(0.42, 0.035, 6, 16, Math.PI)
};
const matCache = {};
const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return matCache[k] || (matCache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o || {}))); };

export class Bean {
  constructor(opts) {
    opts = opts || {};
    const R = opts.rand || Math.random;
    this.skin = opts.skin != null ? opts.skin : SKINS[Math.floor(R() * SKINS.length)];
    this.shirt = opts.shirt != null ? opts.shirt : SHIRTS[Math.floor(R() * SHIRTS.length)];
    this.hat = opts.hat || HATS[Math.floor(R() * HATS.length)];
    this.scale = opts.scale || (0.9 + R() * 0.25);
    const g = this.root = new THREE.Group();
    this.pivot = new THREE.Group(); g.add(this.pivot);          // tilts / squashes
    const body = new THREE.Mesh(GEO.body, mat(this.shirt)); body.position.y = 0.72; this.pivot.add(body);
    const head = this.head = new THREE.Group(); head.position.y = 1.32; this.pivot.add(head);
    head.add(new THREE.Mesh(GEO.head, mat(this.skin)));
    // eyes
    this.eyes = [];
    [-0.13, 0.13].forEach(x => {
      const e = new THREE.Group(); e.position.set(x, 0.05, 0.31);
      const w = new THREE.Mesh(GEO.eye, mat(0xffffff, { roughness: 0.3 })); w.scale.set(1, 1.15, 0.7);
      const p = new THREE.Mesh(GEO.pupil, mat(0x1a1430, { roughness: 0.2 })); p.position.z = 0.07;
      e.add(w, p); e.pupil = p; head.add(e); this.eyes.push(e);
    });
    this.brows = [-0.13, 0.13].map((x, i) => { const b = new THREE.Mesh(GEO.brow, mat(0x2a1f3d)); b.position.set(x, 0.2, 0.33); b.side = i ? 1 : -1; head.add(b); return b; });
    // mouth from the atlas
    const mt = getMouthTex().clone(); mt.needsUpdate = true; mt.repeat.set(1 / MOUTHS.length, 1);
    this.mouthTex = mt;
    this.mouth = new THREE.Mesh(GEO.mouth, new THREE.MeshBasicMaterial({ map: mt, transparent: true })); this.mouth.position.set(0, -0.15, 0.37); head.add(this.mouth);
    this.setMouth('smile');
    // hats
    this.addHat(head);
    // arms (pivot at shoulder)
    this.arms = [-1, 1].map(side => {
      const sh = new THREE.Group(); sh.position.set(side * 0.42, 0.98, 0);
      const a = new THREE.Mesh(GEO.arm, mat(this.shirt)); a.position.y = -0.22; const h = new THREE.Mesh(GEO.hand, mat(this.skin)); h.position.y = -0.45;
      sh.add(a, h); sh.side = side; this.pivot.add(sh); return sh;
    });
    this.feet = [-1, 1].map(side => { const f = new THREE.Mesh(GEO.foot, mat(0x2a1f3d)); f.scale.set(1, 0.7, 1.4); f.position.set(side * 0.2, 0.1, 0.05); f.side = side; this.pivot.add(f); return f; });
    g.scale.setScalar(this.scale);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    this.mouth.castShadow = false;
    this.t = R() * 10; this.blink = 2 + R() * 3; this.mood = 'calm'; this.walkPhase = 0; this.speed = 0;
  }
  addHat(head) {
    const h = this.hat;
    if (h === 'cap') { const c = new THREE.Mesh(GEO.cap, mat(0x2b2b3a)); c.position.y = 0.06; const v = new THREE.Mesh(GEO.visor, mat(0x2b2b3a)); v.position.set(0, 0.1, 0.25); v.scale.z = 1.2; head.add(c, v); }
    if (h === 'bun') { const b = new THREE.Mesh(GEO.bun, mat(0x2a1a14)); b.position.set(0, 0.36, -0.12); const hair = new THREE.Mesh(GEO.cap, mat(0x2a1a14)); hair.position.y = 0.04; hair.scale.set(1.02, 0.9, 1.02); head.add(b, hair); }
    if (h === 'sunhat') { const b = new THREE.Mesh(GEO.brim, mat(0xe9c46a)); b.position.y = 0.26; const c = new THREE.Mesh(GEO.crown, mat(0xe9c46a)); c.position.y = 0.38; const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 16), mat(0xe76f51)); band.position.y = 0.3; head.add(b, c, band); }
    if (h === 'spiky') { for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(GEO.spike, mat(0x1d1410)); const a = (i / 6) * Math.PI - Math.PI / 2; s.position.set(Math.sin(a) * 0.22, 0.34, -Math.cos(a) * 0.1); s.rotation.z = -Math.sin(a) * 0.6; head.add(s); } }
    if (h === 'headphones') { const band = new THREE.Mesh(GEO.band, mat(0x222222)); band.position.y = 0.02; head.add(band); [-1, 1].forEach(s => { const c = new THREE.Mesh(GEO.cup, mat(0xff5d5d)); c.rotation.z = Math.PI / 2; c.position.set(s * 0.4, 0, 0); head.add(c); }); }
    if (h === 'bald') { [-1, 1].forEach(s => { const t = new THREE.Mesh(GEO.bun, mat(0xeeeeee)); t.scale.set(0.8, 0.6, 1); t.position.set(s * 0.34, 0.05, -0.05); head.add(t); }); }
  }
  setMouth(m) { const i = MOUTHS.indexOf(m); if (i < 0 || this.mouthNow === m) return; this.mouthNow = m; this.mouthTex.offset.x = i / MOUTHS.length; }
  setMood(m) {
    if (this.mood === m) return; this.mood = m;
    const brow = { calm: 0, happy: -0.15, scared: 0.45, angry: -0.45, dizzy: 0.2, wheee: 0.35 }[m] || 0;
    this.brows.forEach(b => { b.rotation.z = b.side * brow; b.position.y = m === 'scared' || m === 'wheee' ? 0.25 : 0.2; });
    this.setMouth({ calm: 'smile', happy: 'grin', scared: 'scream', angry: 'flat', dizzy: 'wobbly', wheee: 'o' }[m] || 'smile');
    this.eyes.forEach(e => e.scale.setScalar(m === 'scared' || m === 'wheee' ? 1.3 : 1));
  }
  // anim: 'idle' | 'walk' | 'run' | 'panic' | 'sit' | 'wave' | 'flail' | 'dance' | 'angry'
  animate(dt, anim, speed) {
    this.t += dt;
    const t = this.t;
    // blink
    this.blink -= dt;
    const bl = this.blink < 0.12 && this.mood !== 'scared' ? 0.12 : 1;
    this.eyes.forEach(e => e.scale.y = (this.mood === 'scared' ? 1.3 : 1) * bl);
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    const L = THREE.MathUtils.lerp, A = this.arms, F = this.feet, P = this.pivot;
    let armX = [0, 0], armZ = [-0.15, 0.15], footZ = [0.05, 0.05], footY = [0.1, 0.1], bob = 0, lean = 0, squash = 1, headRot = 0;
    if (anim === 'walk' || anim === 'run' || anim === 'panic') {
      const f = anim === 'walk' ? 7 : 13; this.walkPhase += dt * f * Math.max(0.6, speed / (anim === 'walk' ? 1.3 : 4));
      const ph = this.walkPhase, s = Math.sin(ph), c = Math.cos(ph);
      footZ = [s * 0.25, -s * 0.25]; footY = [0.1 + Math.max(0, c) * 0.12, 0.1 + Math.max(0, -c) * 0.12];
      bob = Math.abs(Math.sin(ph)) * (anim === 'walk' ? 0.05 : 0.1); lean = anim === 'walk' ? 0.06 : 0.25;
      if (anim === 'panic') { armX = [-2.8 + Math.sin(t * 25) * 0.5, -2.8 + Math.cos(t * 25) * 0.5]; armZ = [-0.4, 0.4]; }
      else { armX = [-s * (anim === 'run' ? 1.1 : 0.5), s * (anim === 'run' ? 1.1 : 0.5)]; }
      squash = 1 - Math.abs(Math.cos(ph)) * 0.03;
    } else if (anim === 'flail') { armX = [Math.sin(t * 22) * 2.5, Math.cos(t * 19) * 2.5]; armZ = [-1.2, 1.2]; footZ = [Math.sin(t * 20) * 0.3, Math.cos(t * 20) * 0.3]; }
    else if (anim === 'wave') { armX = [0, -2.6]; armZ = [-0.15, 0.4 + Math.sin(t * 10) * 0.4]; bob = Math.abs(Math.sin(t * 5)) * 0.04; }
    else if (anim === 'dance') { armX = [-2.6 + Math.sin(t * 8) * 0.5, -2.6 - Math.sin(t * 8) * 0.5]; bob = Math.abs(Math.sin(t * 8)) * 0.12; headRot = Math.sin(t * 8) * 0.25; squash = 1 + Math.sin(t * 16) * 0.05; }
    else if (anim === 'angry') { armX = [-1.5 + Math.sin(t * 18) * 0.4, 0]; armZ = [-0.3, 0.2]; headRot = Math.sin(t * 12) * 0.08; }
    else if (anim === 'sit') { footZ = [0.35, 0.35]; footY = [0.25, 0.25]; armX = [-0.3, -0.3]; }
    else if (anim === 'drive') { armX = [-1.2, -1.2]; armZ = [-0.1, 0.1]; footZ = [0.3, 0.3]; }
    else { bob = Math.sin(t * 2) * 0.015; armX = [Math.sin(t * 1.5) * 0.05, -Math.sin(t * 1.5) * 0.05]; }
    const k = Math.min(1, dt * 14);
    A.forEach((a, i) => { a.rotation.x = L(a.rotation.x, armX[i], k); a.rotation.z = L(a.rotation.z, armZ[i], k); });
    F.forEach((f, i) => { f.position.z = L(f.position.z, footZ[i], k); f.position.y = L(f.position.y, footY[i], k); });
    P.position.y = bob; P.rotation.x = L(P.rotation.x, lean, k); P.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.head.rotation.z = L(this.head.rotation.z, headRot, k);
  }
  lookAt(worldPos) { // pupils follow a point
    const local = this.head.worldToLocal(worldPos.clone());
    const d = local.normalize();
    this.eyes.forEach(e => { e.pupil.position.x = THREE.MathUtils.clamp(d.x * 0.05, -0.04, 0.04); e.pupil.position.y = THREE.MathUtils.clamp(d.y * 0.05, -0.04, 0.04); });
  }
}

// Turns a bean into a tumbling physics body for a while.
export function makeRagdollBody(physics, mats, pos, vel) {
  const b = new CANNON.Body({ mass: 55, material: mats.prop, linearDamping: 0.08, angularDamping: 0.15 });
  b.addShape(new CANNON.Sphere(0.42), new CANNON.Vec3(0, 0.7, 0));
  b.addShape(new CANNON.Sphere(0.36), new CANNON.Vec3(0, 1.3, 0));
  b.position.set(pos.x, pos.y, pos.z);
  b.velocity.set(vel.x, vel.y, vel.z);
  b.angularVelocity.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14);
  physics.addBody(b);
  return b;
}
