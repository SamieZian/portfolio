// Visual effects: puffs, sparks, water spray, dizzy stars, comic pop-up text (DOM, always crisp).
import * as THREE from 'three';

function spriteTex(draw) { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const TEX = {
  puff: spriteTex(x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }),
  spark: spriteTex(x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 10, 0, Math.PI * 2); x.fill(); }),
  drop: spriteTex(x => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 24); g.addColorStop(0, 'rgba(220,245,255,1)'); g.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }),
  star: spriteTex(x => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#2a1f3d'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 26; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); }),
  confetti: spriteTex(x => { x.fillStyle = '#fff'; x.fillRect(16, 24, 32, 16); })
};

export class FX {
  constructor(scene) {
    this.scene = scene; this.parts = []; this.pool = []; this.texts = []; this.dizzy = [];
    this.layer = document.getElementById('fx-layer');
    this.camera = null;
  }
  spawn(tex, pos, vel, life, size, color, opts) {
    let s = this.pool.pop();
    if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); this.scene.add(s); }
    s.material.map = tex; s.material.color.set(color || 0xffffff); s.material.opacity = 1; s.material.blending = opts && opts.add ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.needsUpdate = true;
    s.visible = true; s.position.copy(pos); s.scale.setScalar(size);
    this.parts.push({ s, vel: vel.clone(), life, max: life, size, grow: (opts && opts.grow) || 0, grav: (opts && opts.grav) || 0, spin: opts && opts.spin });
  }
  puff(pos, color, n, spread) {
    for (let i = 0; i < (n || 1); i++) this.spawn(TEX.puff, pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * (spread || 0.3), 0, (Math.random() - 0.5) * (spread || 0.3))), new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8), 0.9 + Math.random() * 0.4, 0.6, color || 0xd8d2c8, { grow: 1.6 });
  }
  sparks(pos, n) { for (let i = 0; i < n; i++) this.spawn(TEX.spark, pos, new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 5, (Math.random() - 0.5) * 9), 0.4 + Math.random() * 0.3, 0.18, [0xffe066, 0xffb703, 0xffffff][i % 3], { grav: 18, add: true }); }
  confetti(pos) { const cols = [0xff5d9e, 0xffd23f, 0x4ecdc4, 0x9b5de5, 0xff9f1c, 0x17b890]; for (let i = 0; i < 60; i++) this.spawn(TEX.confetti, pos.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3((Math.random() - 0.5) * 10, 6 + Math.random() * 8, (Math.random() - 0.5) * 10), 2 + Math.random(), 0.35, cols[i % cols.length], { grav: 12 }); }
  cash(pos) { for (let i = 0; i < 8; i++) this.spawn(TEX.star, pos.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3((Math.random() - 0.5) * 6, 5 + Math.random() * 4, (Math.random() - 0.5) * 6), 1, 0.5, 0xffffff, { grav: 12 }); }
  stars(pos) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star, depthWrite: false })); s.scale.setScalar(0.4); g.add(s); }
    g.position.set(pos.x, 2.1, pos.z); this.scene.add(g); this.dizzy.push({ g, life: 2.6, at: pos });
  }
  text(pos, msg, color) {
    const el = document.createElement('div'); el.className = 'pop'; el.textContent = msg; el.style.color = color || '#fff';
    el.style.setProperty('--r', ((Math.random() - 0.5) * 16) + 'deg');
    this.layer.appendChild(el); this.texts.push({ el, pos: pos.clone(), life: 1.4 });
  }
  update(dt, camera, sprays, car) {
    this.camera = camera;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; this.pool.push(p.s); this.parts.splice(i, 1); continue; }
      p.vel.y -= p.grav * dt; p.s.position.addScaledVector(p.vel, dt);
      const k = p.life / p.max; p.s.material.opacity = Math.min(1, k * 1.5); p.s.scale.setScalar(p.size * (1 + (1 - k) * p.grow));
      if (p.s.position.y < 0.05 && p.grav) { p.s.position.y = 0.05; p.vel.multiplyScalar(0.3); }
    }
    // fountains & broken hydrants
    sprays.forEach(sp => {
      if (sp.life != null) { sp.life -= dt; if (sp.life < 0) return; }
      if (car.mesh.position.distanceTo(new THREE.Vector3(sp.x, 0, sp.z)) > 90) return;
      const n = Math.random() < (sp.rate * dt) % 1 ? Math.ceil(sp.rate * dt) : Math.floor(sp.rate * dt);
      for (let k = 0; k < n; k++) this.spawn(TEX.drop, new THREE.Vector3(sp.x, sp.y, sp.z), new THREE.Vector3((Math.random() - 0.5) * sp.spread * 2, sp.up * (0.8 + Math.random() * 0.4), (Math.random() - 0.5) * sp.spread * 2), 1.3, 0.35, 0xbfe8ff, { grav: 14 });
    });
    for (let i = this.dizzy.length - 1; i >= 0; i--) {
      const d = this.dizzy[i]; d.life -= dt;
      d.g.children.forEach((s, k) => { const a = d.life * 5 + k * Math.PI / 2; s.position.set(Math.cos(a) * 0.5, Math.sin(d.life * 9 + k) * 0.08, Math.sin(a) * 0.5); });
      if (d.life <= 0) { this.scene.remove(d.g); this.dizzy.splice(i, 1); }
    }
    // DOM pop-up texts projected from 3D
    const W = window.innerWidth, H = window.innerHeight, v = new THREE.Vector3();
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; t.life -= dt; t.pos.y += dt * 1.6;
      if (t.life <= 0) { t.el.remove(); this.texts.splice(i, 1); continue; }
      v.copy(t.pos).project(camera);
      if (v.z > 1) { t.el.style.display = 'none'; continue; }
      t.el.style.display = '';
      t.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%) rotate(var(--r)) scale(${t.life > 1.2 ? (1.4 - t.life) * 5 : 1})`;
      t.el.style.opacity = Math.min(1, t.life * 2);
    }
  }
}
