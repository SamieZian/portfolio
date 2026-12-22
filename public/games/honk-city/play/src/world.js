// Honk City: procedural city. Roads, blocks, buildings, parks, a market, a stunt plaza, props.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';

export const CITY = { N: 6, BLOCK: 58, ROAD: 18, SIDEWALK: 4 };
CITY.CELL = CITY.BLOCK + CITY.ROAD;
CITY.SIZE = CITY.N * CITY.CELL + CITY.ROAD;

// small seeded random so the city is the same every time
export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

// colours
const PASTELS = [0xf4a261, 0xe9c46a, 0xe76f51, 0x8ecae6, 0xcdb4db, 0x90be6d, 0xffafcc, 0xa8dadc, 0xffd6a5, 0xbde0fe, 0xf6bd60, 0xb5e48c];

export function buildWorld(scene, physics, mats) {
  const R = rng(20261222);
  const { N, BLOCK, ROAD, CELL, SIZE, SIDEWALK } = CITY;
  const world = { colliders: [], props: [], blocks: [], roads: [], spawnPoints: [], sidewalkLoops: [], ramps: [] };

  // ---------- textures ----------
  const winTex = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(0, 112, 128, 16);
    ctx.fillStyle = '#3d5a80'; ctx.fillRect(22, 26, 84, 72);
    ctx.fillStyle = '#98c1d9'; ctx.fillRect(26, 30, 76, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(30, 34, 14, 56);
    ctx.fillStyle = '#3d5a80'; ctx.fillRect(62, 30, 4, 64);
    ctx.fillStyle = '#cfcfcf'; ctx.fillRect(18, 98, 92, 8);
  }, true);
  const roadTex = canvasTex(64, 256, (ctx) => {
    ctx.fillStyle = '#4a4a55'; ctx.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * 64, Math.random() * 256, 2, 2); }
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(29, 0, 2.5, 256); ctx.fillRect(33, 0, 2.5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(13, 0, 2, 120); ctx.fillRect(49, 0, 2, 120);
  }, true);
  const grassTex = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#7cc45a'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 600; i++) { ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,140,60,0.35)' : 'rgba(170,230,120,0.3)'; ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 3); }
  }, true);
  const tileTex = canvasTex(64, 64, (ctx) => {
    ctx.fillStyle = '#d9d2c5'; ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#bdb5a6'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 31, 31); ctx.strokeRect(33, 1, 30, 31); ctx.strokeRect(1, 33, 31, 30); ctx.strokeRect(33, 33, 30, 30);
  }, true);
  const zebraTex = canvasTex(64, 64, (ctx) => { ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(0, 0, 64, 64); ctx.fillStyle = '#f2f2f2'; for (let i = 0; i < 4; i++) ctx.fillRect(i * 16 + 2, 0, 9, 64); });

  // ---------- ground ----------
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x6fb04a, map: grassTex, roughness: 1 });
  grassTex.repeat.set(SIZE / 6, SIZE / 6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 600, SIZE + 600), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(SIZE / 2, -0.02, SIZE / 2); ground.receiveShadow = true; scene.add(ground);
  // a huge thin box instead of a Plane: SAP broadphase ray queries miss infinite planes
  const groundBody = new CANNON.Body({ mass: 0, material: mats.ground, shape: new CANNON.Box(new CANNON.Vec3(CITY.SIZE, 1, CITY.SIZE)) });
  groundBody.position.set(CITY.SIZE / 2, -1, CITY.SIZE / 2); physics.addBody(groundBody);

  // ---------- roads ----------
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 });
  const roadGeos = [];
  for (let i = 0; i <= N; i++) {
    const c = i * CELL + ROAD / 2;
    world.roads.push({ axis: 'x', c }, { axis: 'z', c });
    // north-south road along z at x=c (texture runs along v)
    const g1 = new THREE.PlaneGeometry(ROAD, SIZE); g1.rotateX(-Math.PI / 2); g1.translate(c, 0.01, SIZE / 2);
    scaleUV(g1, 1, SIZE / 24); roadGeos.push(g1);
    const g2 = new THREE.PlaneGeometry(ROAD, SIZE); g2.rotateX(-Math.PI / 2); g2.rotateY(Math.PI / 2); g2.translate(SIZE / 2, 0.012, c);
    scaleUV(g2, 1, SIZE / 24); roadGeos.push(g2);
  }
  const roads = new THREE.Mesh(mergeGeometries(roadGeos), roadMat); roads.receiveShadow = true; scene.add(roads);
  // intersections (plain asphalt over the markings) + zebra crossings
  const interGeos = [], zebraGeos = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const x = i * CELL + ROAD / 2, z = j * CELL + ROAD / 2;
    const g = new THREE.PlaneGeometry(ROAD, ROAD); g.rotateX(-Math.PI / 2); g.translate(x, 0.02, z); interGeos.push(g);
    [[0, ROAD / 2 + 2, 0], [0, -ROAD / 2 - 2, 0], [ROAD / 2 + 2, 0, 1], [-ROAD / 2 - 2, 0, 1]].forEach(([dx, dz, rot]) => {
      const zg = new THREE.PlaneGeometry(ROAD * 0.8, 3.2); zg.rotateX(-Math.PI / 2); if (rot) zg.rotateY(Math.PI / 2); zg.translate(x + dx, 0.025, z + dz); scaleUV(zg, ROAD * 0.8 / 4, 1); zebraGeos.push(zg);
    });
  }
  const inter = new THREE.Mesh(mergeGeometries(interGeos), new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 0.95 })); inter.receiveShadow = true; scene.add(inter);
  zebraTex.wrapS = THREE.RepeatWrapping;
  const zebra = new THREE.Mesh(mergeGeometries(zebraGeos), new THREE.MeshStandardMaterial({ map: zebraTex, transparent: true, roughness: 0.9 })); zebra.receiveShadow = true; scene.add(zebra);

  // ---------- blocks ----------
  const sidewalkGeos = [], buildingGeos = [], roofGeos = [], awningGeos = [], grassGeos = [], plazaGeos = [];
  const types = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) types.push({ i, j, type: 'buildings' });
  const setType = (i, j, t) => { types.find(b => b.i === i && b.j === j).type = t; };
  setType(2, 2, 'plaza'); setType(3, 3, 'stunt'); setType(1, 4, 'park'); setType(4, 1, 'park'); setType(3, 2, 'market'); setType(0, 0, 'garage'); setType(5, 5, 'park');

  const addBox = (geos, w, h, d, x, y, z, color, uvRepeat) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
    if (uvRepeat) boxWindowUV(g, w, h, d); else flatUV(g);
    colorGeo(g, color); geos.push(g); return g;
  };
  const addCollider = (w, h, d, x, y, z, rotY) => {
    const b = new CANNON.Body({ mass: 0, material: mats.wall, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) });
    b.position.set(x, y, z); if (rotY) b.quaternion.setFromEuler(0, rotY, 0); physics.addBody(b); world.colliders.push(b); return b;
  };

  types.forEach(bl => {
    const x0 = bl.i * CELL + ROAD, z0 = bl.j * CELL + ROAD, cx = x0 + BLOCK / 2, cz = z0 + BLOCK / 2;
    bl.x0 = x0; bl.z0 = z0; bl.cx = cx; bl.cz = cz; world.blocks.push(bl);
    // sidewalk ring (raised a little)
    addBox(sidewalkGeos, BLOCK, 0.2, SIDEWALK, cx, 0.1, z0 + SIDEWALK / 2, 0xd9d2c5);
    addBox(sidewalkGeos, BLOCK, 0.2, SIDEWALK, cx, 0.1, z0 + BLOCK - SIDEWALK / 2, 0xd9d2c5);
    addBox(sidewalkGeos, SIDEWALK, 0.2, BLOCK - SIDEWALK * 2, x0 + SIDEWALK / 2, 0.1, cz, 0xd9d2c5);
    addBox(sidewalkGeos, SIDEWALK, 0.2, BLOCK - SIDEWALK * 2, x0 + BLOCK - SIDEWALK / 2, 0.1, cz, 0xd9d2c5);
    world.sidewalkLoops.push({ x0: x0 + 2, z0: z0 + 2, x1: x0 + BLOCK - 2, z1: z0 + BLOCK - 2 });
    const inner = BLOCK - SIDEWALK * 2, ix0 = x0 + SIDEWALK, iz0 = z0 + SIDEWALK;

    if (bl.type === 'buildings') {
      // split the block into 2x2 lots, each gets a building of random height
      const lots = [[0, 0], [1, 0], [0, 1], [1, 1]];
      lots.forEach(([a, b]) => {
        if (R() < 0.12) return; // empty lot
        const lw = inner / 2 - 2, ld = inner / 2 - 2;
        const w = lw * (0.75 + R() * 0.25), d = ld * (0.75 + R() * 0.25);
        const h = 8 + Math.floor(R() * 6) * 3.5 + (R() < 0.15 ? 18 : 0);
        const bx = ix0 + (a + 0.5) * inner / 2 + (a ? -1 : 1) * (lw - w) / 2, bz = iz0 + (b + 0.5) * inner / 2 + (b ? -1 : 1) * (ld - d) / 2;
        const col = PASTELS[Math.floor(R() * PASTELS.length)];
        addBox(buildingGeos, w, h, d, bx, h / 2, bz, col, true);
        addCollider(w, h, d, bx, h / 2, bz);
        // roof trim + roof props
        addBox(roofGeos, w + 0.6, 0.6, d + 0.6, bx, h + 0.3, bz, 0x3a3550);
        if (R() < 0.6) addBox(roofGeos, 2.4, 2.6, 2.4, bx + (R() - 0.5) * w * 0.5, h + 1.9, bz + (R() - 0.5) * d * 0.5, 0x2b2b36);
        if (R() < 0.5) addBox(roofGeos, 3, 1.2, 2, bx - (R() - 0.5) * w * 0.4, h + 1.2, bz + (R() - 0.5) * d * 0.4, 0xcfd2dc);
        // shop awning on the street-facing sides
        const awn = PASTELS[Math.floor(R() * PASTELS.length)];
        if (b === 0) addBox(awningGeos, w * 0.8, 0.3, 2.2, bx, 3.6, bz - d / 2 - 1.1, awn);
        if (b === 1) addBox(awningGeos, w * 0.8, 0.3, 2.2, bx, 3.6, bz + d / 2 + 1.1, awn);
        world.spawnPoints.push({ x: bx, z: b === 0 ? z0 + 2 : z0 + BLOCK - 2 });
      });
    } else if (bl.type === 'park' || bl.type === 'garage') {
      const g = new THREE.PlaneGeometry(inner, inner); g.rotateX(-Math.PI / 2); g.translate(cx, 0.05, cz); scaleUV(g, inner / 8, inner / 8); grassGeos.push(g);
      for (let k = 0; k < (bl.type === 'park' ? 10 : 3); k++) world.props.push({ type: 'tree', x: ix0 + 4 + R() * (inner - 8), z: iz0 + 4 + R() * (inner - 8) });
      if (bl.type === 'park') { world.props.push({ type: 'pond', x: cx, z: cz }); for (let k = 0; k < 4; k++) world.props.push({ type: 'bench', x: cx + (k - 1.5) * 8, z: cz + 12 }); }
      if (bl.type === 'garage') world.garage = { x: cx, z: cz };
    } else if (bl.type === 'plaza') {
      addBox(plazaGeos, inner, 0.25, inner, cx, 0.12, cz, 0xe8dcc8);
      world.props.push({ type: 'fountain', x: cx, z: cz });
      world.plaza = { x: cx, z: cz };
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; world.props.push({ type: 'cone', x: cx + Math.cos(a) * 14, z: cz + Math.sin(a) * 14 }); }
    } else if (bl.type === 'stunt') {
      const g = new THREE.BoxGeometry(inner, 0.2, inner); g.translate(cx, 0.1, cz); flatUV(g); colorGeo(g, 0x9aa3b5); plazaGeos.push(g);
      world.stunt = { x: cx, z: cz };
      // ramps
      [[cx - 10, cz, 0], [cx + 12, cz - 12, Math.PI / 2], [cx + 8, cz + 14, Math.PI]].forEach(([rx, rz, ry]) => world.ramps.push({ x: rx, z: rz, ry }));
      for (let k = 0; k < 10; k++) world.props.push({ type: 'crate', x: cx + 14 + (k % 3) * 1.3, z: cz + 2 + Math.floor(k / 3) * 1.3, y: 0.65 + Math.floor(k / 9) * 1.3 });
    } else if (bl.type === 'market') {
      addBox(plazaGeos, inner, 0.22, inner, cx, 0.11, cz, 0xe9d8b8);
      world.market = { x: cx, z: cz };
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) world.props.push({ type: 'stall', x: ix0 + 9 + a * (inner - 18) / 2, z: iz0 + 9 + b * (inner - 18) / 2, color: PASTELS[(a * 3 + b) % PASTELS.length] });
    }
    // street furniture along the sidewalks
    for (let k = 0; k < 4; k++) {
      const side = k % 4, t = 0.2 + R() * 0.6;
      const pos = side === 0 ? [x0 + BLOCK * t, z0 + 1.2] : side === 1 ? [x0 + BLOCK * t, z0 + BLOCK - 1.2] : side === 2 ? [x0 + 1.2, z0 + BLOCK * t] : [x0 + BLOCK - 1.2, z0 + BLOCK * t];
      world.props.push({ type: R() < 0.5 ? 'lamp' : (R() < 0.5 ? 'bin' : 'hydrant'), x: pos[0], z: pos[1] });
      if (bl.type === 'buildings' && R() < 0.5) world.props.push({ type: 'tree', x: pos[0] + (side < 2 ? 6 : 0), z: pos[1] + (side >= 2 ? 6 : 0), small: true });
    }
  });

  const buildingMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: winTex, roughness: 0.85 });
  const bMesh = new THREE.Mesh(mergeGeometries(buildingGeos), buildingMat); bMesh.castShadow = bMesh.receiveShadow = true; scene.add(bMesh);
  const flatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  [roofGeos, awningGeos, plazaGeos].forEach(gs => { if (!gs.length) return; const m = new THREE.Mesh(mergeGeometries(gs), flatMat); m.castShadow = m.receiveShadow = true; scene.add(m); });
  const sw = new THREE.Mesh(mergeGeometries(sidewalkGeos), new THREE.MeshStandardMaterial({ vertexColors: true, map: tileTex, roughness: 0.95 })); sw.receiveShadow = true; scene.add(sw);
  if (grassGeos.length) { const gm = new THREE.Mesh(mergeGeometries(grassGeos), groundMat); gm.receiveShadow = true; scene.add(gm); }

  // city edge: a low wall + fence collider so you cannot drive off the map
  [[SIZE / 2, -1, SIZE + 2, 2], [SIZE / 2, SIZE + 1, SIZE + 2, 2], [-1, SIZE / 2, 2, SIZE + 2], [SIZE + 1, SIZE / 2, 2, SIZE + 2]].forEach(([x, z, w, d]) => {
    addCollider(w, 6, d, x, 3, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.8 })); m.position.set(x, 0.6, z); m.castShadow = true; scene.add(m);
  });

  // ramps (static, drive-able)
  world.ramps.forEach(r => {
    const L = 10, W = 6, H = 2.6, ang = Math.atan2(H, L);
    const geo = new THREE.BoxGeometry(W, 0.6, L / Math.cos(ang));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xff5d7a, roughness: 0.7 }));
    const stripes = new THREE.Mesh(new THREE.BoxGeometry(W * 0.2, 0.62, L / Math.cos(ang)), new THREE.MeshStandardMaterial({ color: 0xffd23f }));
    m.add(stripes);
    const grp = new THREE.Group(); grp.add(m); m.rotation.x = -ang; m.position.y = H / 2; grp.position.set(r.x, 0, r.z); grp.rotation.y = r.ry; scene.add(grp);
    m.castShadow = m.receiveShadow = true;
    const body = new CANNON.Body({ mass: 0, material: mats.ground, shape: new CANNON.Box(new CANNON.Vec3(W / 2, 0.3, L / Math.cos(ang) / 2)) });
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, r.ry, 0, 'YXZ'));
    body.quaternion.set(q.x, q.y, q.z, q.w); body.position.set(r.x, H / 2, r.z); physics.addBody(body);
  });

  return world;
}

// ---------- geometry helpers ----------
function scaleUV(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
function flatUV(g) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.02); }
function boxWindowUV(g, w, h, d) {
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const uv = g.attributes.uv, floors = h / 3.5;
  const faces = [[d / 4, floors], [d / 4, floors], [0, 0], [0, 0], [w / 4, floors], [w / 4, floors]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [su, sv] = faces[f];
    if (!su) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, Math.round(uv.getX(i) * su), uv.getY(i) * sv);
  }
}
function colorGeo(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}
