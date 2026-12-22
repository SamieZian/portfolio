// Street props. Most of them can be knocked flying (that is the point).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const M = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, flatShading: true }, extra || {}));
const MAT = {
  trunk: M(0x8a5a35), leaf: M(0x4cbb5e), leaf2: M(0x3a9e4c), metal: M(0x4a4a5a, { metalness: 0.3 }), light: M(0xfff3b0, { emissive: 0xffe9a6, emissiveIntensity: 0.6 }),
  bin: M(0x2f9e5b), binLid: M(0x247a46), hydrant: M(0xe63946), cone: M(0xff7b00), white: M(0xffffff), crate: M(0xd9a066), wood: M(0xb07a4a),
  stone: M(0xcfc6b4), water: new THREE.MeshStandardMaterial({ color: 0x5ec8f2, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }),
  fruit: [M(0xff4d4d), M(0xffb703), M(0x9bd14b), M(0xff7b00), M(0x9b5de5)]
};
const GEO = {
  trunk: new THREE.CylinderGeometry(0.25, 0.35, 3, 6), leafBig: new THREE.IcosahedronGeometry(2.4, 0), leafSmall: new THREE.IcosahedronGeometry(1.6, 0),
  pole: new THREE.CylinderGeometry(0.12, 0.15, 6, 6), lampHead: new THREE.BoxGeometry(1.2, 0.3, 0.5),
  bin: new THREE.CylinderGeometry(0.45, 0.4, 1.1, 10), binLid: new THREE.CylinderGeometry(0.5, 0.5, 0.15, 10),
  hydrant: new THREE.CylinderGeometry(0.25, 0.3, 0.9, 8), hydrantCap: new THREE.SphereGeometry(0.27, 8, 6),
  cone: new THREE.ConeGeometry(0.35, 0.9, 10), coneBase: new THREE.BoxGeometry(0.7, 0.08, 0.7), coneStripe: new THREE.CylinderGeometry(0.21, 0.26, 0.15, 10),
  crate: new THREE.BoxGeometry(1.2, 1.2, 1.2), benchSeat: new THREE.BoxGeometry(2.4, 0.15, 0.7), benchLeg: new THREE.BoxGeometry(0.15, 0.5, 0.6), benchBack: new THREE.BoxGeometry(2.4, 0.6, 0.12),
  fruit: new THREE.SphereGeometry(0.28, 8, 6), stallTop: new THREE.BoxGeometry(3.6, 0.15, 2.4), stallPole: new THREE.BoxGeometry(0.12, 2.4, 0.12), stallTable: new THREE.BoxGeometry(3.2, 0.9, 1.6)
};

export class Props {
  constructor(scene, physics, mats, list) {
    this.scene = scene; this.physics = physics; this.mats = mats; this.items = []; this.sprays = [];
    const treeTrunks = [], treeLeaves = [];
    list.forEach(p => {
      switch (p.type) {
        case 'tree': { const s = p.small ? 0.7 : 1; treeTrunks.push([p.x, p.z, s]); treeLeaves.push([p.x, p.z, s]); this.staticCyl(p.x, p.z, 0.35 * s, 3 * s); break; }
        case 'lamp': this.lamp(p); break;
        case 'bin': this.dyn(p, this.binMesh(), new CANNON.Cylinder(0.45, 0.4, 1.1, 8), 8, 0.55, 'bin'); break;
        case 'hydrant': this.hydrant(p); break;
        case 'cone': this.dyn(p, this.coneMesh(), new CANNON.Cylinder(0.08, 0.35, 0.9, 6), 2, 0.45, 'cone'); break;
        case 'crate': this.dyn(p, this.crateMesh(), new CANNON.Box(new CANNON.Vec3(0.6, 0.6, 0.6)), 6, p.y || 0.6, 'crate'); break;
        case 'bench': this.dyn(p, this.benchMesh(), new CANNON.Box(new CANNON.Vec3(1.2, 0.45, 0.4)), 20, 0.5, 'bench'); break;
        case 'stall': this.stall(p); break;
        case 'fountain': this.fountain(p); break;
        case 'pond': this.pond(p); break;
      }
    });
    // instanced trees (static)
    const tr = new THREE.InstancedMesh(GEO.trunk, MAT.trunk, treeTrunks.length), lf = new THREE.InstancedMesh(GEO.leafBig, MAT.leaf, treeLeaves.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    treeTrunks.forEach(([x, z, s], i) => { tr.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1.5 * s, z), q, sc.set(s, s, s))); });
    treeLeaves.forEach(([x, z, s], i) => { const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (x * 13 + z) % 6, 0)); lf.setMatrixAt(i, m.compose(new THREE.Vector3(x, 4.2 * s, z), qq, sc.set(s, s * 1.15, s))); });
    tr.castShadow = lf.castShadow = true; tr.receiveShadow = lf.receiveShadow = true;
    scene.add(tr, lf); this.treeLeaves = lf;
  }
  staticCyl(x, z, r, h) {
    const b = new CANNON.Body({ mass: 0, material: this.mats.wall, shape: new CANNON.Cylinder(r, r, h, 6) });
    b.position.set(x, h / 2, z); this.physics.addBody(b);
  }
  dyn(p, mesh, shape, mass, y, kind, opts) {
    const b = new CANNON.Body({ mass, material: this.mats.prop, shape, allowSleep: true, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.6, linearDamping: 0.05, angularDamping: 0.1 });
    b.position.set(p.x, y, p.z); if (p.ry) b.quaternion.setFromEuler(0, p.ry, 0);
    this.physics.addBody(b); b.sleep();
    mesh.position.set(p.x, y, p.z); mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(mesh);
    const item = Object.assign({ mesh, body: b, kind, hit: false, points: { cone: 10, bin: 15, crate: 10, bench: 25, lamp: 40, hydrant: 50, fruit: 5 }[kind] || 10 }, opts || {});
    b.userData = { prop: item };
    this.items.push(item);
    return item;
  }
  binMesh() { const g = new THREE.Group(); const a = new THREE.Mesh(GEO.bin, MAT.bin); const l = new THREE.Mesh(GEO.binLid, MAT.binLid); l.position.y = 0.6; g.add(a, l); return g; }
  coneMesh() { const g = new THREE.Group(); const c = new THREE.Mesh(GEO.cone, MAT.cone); const b = new THREE.Mesh(GEO.coneBase, MAT.cone); b.position.y = -0.43; const s = new THREE.Mesh(GEO.coneStripe, MAT.white); s.position.y = 0.02; g.add(c, b, s); return g; }
  crateMesh() { const g = new THREE.Group(); g.add(new THREE.Mesh(GEO.crate, MAT.crate)); const e = new THREE.LineSegments(new THREE.EdgesGeometry(GEO.crate), new THREE.LineBasicMaterial({ color: 0x8a5a2b })); g.add(e); return g; }
  benchMesh() {
    const g = new THREE.Group(); const s = new THREE.Mesh(GEO.benchSeat, MAT.wood); s.position.y = 0.05; const bk = new THREE.Mesh(GEO.benchBack, MAT.wood); bk.position.set(0, 0.45, -0.3);
    [-1, 1].forEach(k => { const l = new THREE.Mesh(GEO.benchLeg, MAT.metal); l.position.set(k * 1, -0.2, 0); g.add(l); }); g.add(s, bk); return g;
  }
  lamp(p) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(GEO.pole, MAT.metal); const head = new THREE.Mesh(GEO.lampHead, MAT.metal); head.position.set(0.4, 3, 0);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.35), MAT.light); bulb.position.set(0.5, 2.83, 0);
    g.add(pole, head, bulb);
    this.dyn(p, g, new CANNON.Box(new CANNON.Vec3(0.18, 3, 0.18)), 40, 3, 'lamp');
  }
  hydrant(p) {
    const g = new THREE.Group(); const a = new THREE.Mesh(GEO.hydrant, MAT.hydrant); const c = new THREE.Mesh(GEO.hydrantCap, MAT.hydrant); c.position.y = 0.45;
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 6), MAT.hydrant); n.rotation.z = Math.PI / 2; n.position.y = 0.15; g.add(a, c, n);
    const it = this.dyn(p, g, new CANNON.Cylinder(0.28, 0.3, 0.9, 6), 30, 0.45, 'hydrant');
    it.sprayAt = { x: p.x, z: p.z };
  }
  stall(p) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(GEO.stallTop, M(p.color)); top.position.y = 2.5;
    const stripes = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.5), MAT.white); stripes.position.y = 2.5; g.add(top, stripes);
    [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]].forEach(([x, z]) => { const pl = new THREE.Mesh(GEO.stallPole, MAT.wood); pl.position.set(x, 1.2, z); g.add(pl); });
    const table = new THREE.Mesh(GEO.stallTable, MAT.wood); table.position.y = 0.45; g.add(table);
    g.position.set(p.x, 0, p.z); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.scene.add(g);
    const tb = new CANNON.Body({ mass: 0, material: this.mats.wall, shape: new CANNON.Box(new CANNON.Vec3(1.6, 0.45, 0.8)) }); tb.position.set(p.x, 0.45, p.z); this.physics.addBody(tb);
    for (let k = 0; k < 8; k++) {
      const fx = p.x - 1.2 + (k % 4) * 0.8, fz = p.z - 0.4 + Math.floor(k / 4) * 0.8;
      const mesh = new THREE.Mesh(GEO.fruit, MAT.fruit[(k + Math.floor(p.x)) % MAT.fruit.length]);
      this.dyn({ x: fx, z: fz }, mesh, new CANNON.Sphere(0.28), 0.5, 1.2, 'fruit');
    }
  }
  fountain(p) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 0.9, 24), MAT.stone); base.position.y = 0.45;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.2, 24), MAT.water); water.position.y = 0.85;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 2.6, 12), MAT.stone); col.position.y = 1.9;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.8, 0.5, 16), MAT.stone); bowl.position.y = 3.2;
    g.add(base, water, col, bowl); g.position.set(p.x, 0, p.z); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.scene.add(g);
    const b = new CANNON.Body({ mass: 0, material: this.mats.wall, shape: new CANNON.Cylinder(5.2, 5.4, 1.2, 12) }); b.position.set(p.x, 0.6, p.z); this.physics.addBody(b);
    this.sprays.push({ x: p.x, y: 3.5, z: p.z, rate: 40, spread: 1.2, up: 6 });
  }
  pond(p) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(6, 24), MAT.water); w.rotation.x = -Math.PI / 2; w.position.set(p.x, 0.08, p.z); w.receiveShadow = true; this.scene.add(w);
  }
  // sync meshes with physics; returns nothing
  update(dt, t) {
    for (const it of this.items) {
      const b = it.body;
      if (b.sleepState === CANNON.Body.SLEEPING && !it.moved) continue;
      it.moved = true;
      it.mesh.position.copy(b.position); it.mesh.quaternion.copy(b.quaternion);
      if (it.kind === 'hydrant' && it.hit && !it.spraying) { it.spraying = true; this.sprays.push({ x: it.sprayAt.x, y: 0.4, z: it.sprayAt.z, rate: 60, spread: 0.6, up: 11, life: 20 }); }
    }
    this.treeLeaves.rotation && (this.treeLeaves.rotation.y = 0);
  }
}
