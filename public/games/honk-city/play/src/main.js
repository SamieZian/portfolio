// Honk City: entry point. Renderer, physics, camera, input, game loop.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { buildWorld, CITY } from './world.js';
import { Props } from './props.js';
import { TukTuk, PAINTS } from './vehicle.js';
import { Crowd } from './people.js';
import { FX } from './fx.js';
import { Missions } from './missions.js';
import { HUD } from './hud.js';
import { Sound } from './sound.js';
import { Save } from './save.js';

const params = new URLSearchParams(location.search);
const BOT = params.get('bot');

// ---------- events ----------
class Events { constructor() { this.h = {}; } on(n, f) { (this.h[n] = this.h[n] || []).push(f); } emit(n, ...a) { (this.h[n] || []).forEach(f => f(...a)); } }
const events = new Events();

// ---------- renderer / scene ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, params.get('lowres') ? 1 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x4fb6f5), SKY_BOTTOM = new THREE.Color(0xcdeeff);
scene.fog = new THREE.Fog(0xcdeeff, 90, 260);
scene.background = SKY_BOTTOM.clone();
// gradient sky dome
const skyGeo = new THREE.SphereGeometry(500, 24, 12);
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: SKY_TOP }, bottom: { value: SKY_BOTTOM } },
  vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP - cameraPosition).y; gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0, 0.5, h)), 1.); }' });
const sky = new THREE.Mesh(skyGeo, skyMat); scene.add(sky);
// clouds: flat white blobs drifting high up
const clouds = new THREE.Group(); scene.add(clouds);
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, fog: false });
for (let i = 0; i < 18; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(6 + Math.random() * 6, 0), cloudMat); s.position.set(k * 7 - 10, Math.random() * 3, Math.random() * 4); s.scale.y = 0.55; c.add(s); }
  c.position.set(Math.random() * CITY.SIZE * 1.6 - CITY.SIZE * 0.3, 110 + Math.random() * 40, Math.random() * CITY.SIZE * 1.6 - CITY.SIZE * 0.3); clouds.add(c);
}
// lights
const hemi = new THREE.HemisphereLight(0xdff3ff, 0x8a7b5a, 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(params.get('lowres') ? 1024 : 2048, params.get('lowres') ? 1024 : 2048);
const sc = sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 260; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- physics ----------
const physics = new CANNON.World({ gravity: new CANNON.Vec3(0, -16, 0) });
physics.broadphase = new CANNON.SAPBroadphase(physics); physics.allowSleep = true; physics.defaultContactMaterial.friction = 0.3;
const mats = { ground: new CANNON.Material('ground'), wall: new CANNON.Material('wall'), car: new CANNON.Material('car'), prop: new CANNON.Material('prop') };
physics.addContactMaterial(new CANNON.ContactMaterial(mats.car, mats.wall, { friction: 0.05, restitution: 0.25 }));
physics.addContactMaterial(new CANNON.ContactMaterial(mats.car, mats.ground, { friction: 0.1, restitution: 0.05 }));
physics.addContactMaterial(new CANNON.ContactMaterial(mats.prop, mats.ground, { friction: 0.5, restitution: 0.2 }));
physics.addContactMaterial(new CANNON.ContactMaterial(mats.prop, mats.car, { friction: 0.2, restitution: 0.4 }));

// ---------- build ----------
const world = buildWorld(scene, physics, mats);
const props = new Props(scene, physics, mats, world.props);
const save = new Save();
const start = world.garage || { x: CITY.ROAD / 2, z: CITY.ROAD / 2 };
const car = new TukTuk(scene, physics, mats, { x: CITY.CELL * 1 + CITY.ROAD / 2, z: CITY.CELL * 1 + CITY.ROAD + 6 }, PAINTS.find(p => p.id === save.data.paint) || PAINTS[0]);
const crowd = new Crowd(scene, physics, mats, world, params.get('lowres') ? 45 : 70, events);
const fx = new FX(scene);
const sound = new Sound(save);
const hud = new HUD(save, events);
const missions = new Missions(scene, physics, mats, world, car, crowd, fx, events, save);

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), orbit: 0, orbitTarget: 0, shake: 0, mode: 0, fov: 62 };
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); hud.resize(w, h); }
window.addEventListener('resize', resize); resize();

// ---------- input ----------
const keys = {};
const input = { up: false, down: false, left: false, right: false, brake: false, boost: false };
window.addEventListener('keydown', e => {
  keys[e.code] = true; sound.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyH' || e.code === 'KeyE') honk();
  if (e.code === 'KeyR') resetCar();
  if (e.code === 'KeyC') cam.mode = (cam.mode + 1) % 2;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'Enter') events.emit('enter');
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
let dragging = false, lastX = 0;
canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; sound.unlock(); });
window.addEventListener('pointerup', () => { dragging = false; cam.orbitTarget = 0; });
window.addEventListener('pointermove', e => { if (dragging && e.pointerType === 'mouse') { cam.orbitTarget += (e.clientX - lastX) * 0.008; lastX = e.clientX; } });
hud.bindTouch(input, { honk: () => honk(), reset: () => resetCar() });

function readInput() {
  if (BOT) return botInput();
  input.up = keys.KeyW || keys.ArrowUp || hud.touch.up; input.down = keys.KeyS || keys.ArrowDown || hud.touch.down;
  input.left = keys.KeyA || keys.ArrowLeft || hud.touch.left; input.right = keys.KeyD || keys.ArrowRight || hud.touch.right;
  input.brake = keys.Space || hud.touch.brake; input.boost = keys.ShiftLeft || keys.ShiftRight || hud.touch.boost;
  return input;
}
// test autopilot: follows the road grid toward the current mission target
const bot = { stuck: 0, rev: 0 };
function botInput() {
  const tgt = missions.target();
  const i = { up: true, down: false, left: false, right: false, brake: false, boost: false };
  if (!tgt) return i;
  const c = car.chassis.position, f = car.forward, dt = 1 / 60;
  const lane = (v) => Math.round((v - CITY.ROAD / 2) / CITY.CELL) * CITY.CELL + CITY.ROAD / 2;
  const cx = lane(c.x), cz = lane(c.z), onV = Math.abs(c.x - cx) < 6, onH = Math.abs(c.z - cz) < 6;
  // road point next to target
  const tx = lane(tgt.x), tz = lane(tgt.z);
  const P = Math.abs(tgt.x - tx) < Math.abs(tgt.z - tz) ? { x: tx, z: tgt.z, v: true } : { x: tgt.x, z: tz, v: false };
  let wp = P;
  const dP = Math.hypot(P.x - c.x, P.z - c.z);
  if (dP > 10) {
    if (P.v) { if (onV && Math.abs(cx - P.x) < 1) wp = P; else if (onH) wp = { x: P.x, z: cz }; else wp = { x: cx, z: lane(P.z) }; }
    else { if (onH && Math.abs(cz - P.z) < 1) wp = P; else if (onV) wp = { x: cx, z: P.z }; else wp = { x: lane(P.x), z: cz }; }
  }
  if (Math.hypot(tgt.x - c.x, tgt.z - c.z) < 9) wp = tgt;
  const ang = Math.atan2(wp.x - c.x, wp.z - c.z) - Math.atan2(f.x, f.z);
  const a = Math.atan2(Math.sin(ang), Math.cos(ang));
  if (a > 0.1) i.left = true; else if (a < -0.1) i.right = true;
  if (Math.abs(a) > 0.8 && car.speed > 9) { i.up = false; i.down = true; }
  const d = Math.hypot(tgt.x - c.x, tgt.z - c.z);
  if (d < 16 && car.speed > 7) { i.up = false; i.down = true; }
  if (d < 5) { i.up = false; i.down = car.fSpeed > 0.5; }
  // unstick: back up for a moment
  if (bot.rev > 0) { bot.rev -= dt; return { up: false, down: true, left: i.right, right: i.left, brake: false, boost: false }; }
  if (car.speed < 1 && d > 6) bot.stuck += dt; else bot.stuck = 0;
  if (bot.stuck > 1.2) { bot.stuck = 0; bot.rev = 1.1; }
  if (car.upDot < 0.4 && car.speed < 2) resetCar();
  return i;
}

function honk() {
  if (state.mode !== 'play') return;
  car.honkT = 0.5; sound.honk(); crowd.honk(car); events.emit('honk');
  fx.text(car.mesh.position.clone().add(new THREE.Vector3(0, 3.2, 0)), 'HONK!', '#ffd23f');
  save.stat('honks');
}
function resetCar() {
  if (state.mode !== 'play') return;
  const p = car.chassis.position, f = car.forward;
  car.reset({ x: p.x, z: p.z }, Math.atan2(f.x, f.z));
}

// ---------- game state ----------
const state = { mode: 'title', paused: false };
function togglePause() { if (state.mode !== 'play') return; state.paused = !state.paused; hud.showPause(state.paused); sound.setPaused(state.paused); }
hud.onStart = (mode) => { state.mode = 'play'; state.paused = false; missions.startShift(mode); if (!BOT) { sound.unlock(); sound.startEngine(); } sound.music('city'); };
hud.onResume = () => togglePause();
hud.onQuit = () => { state.paused = false; hud.showPause(false); missions.endShift(true); };
hud.onPaint = (p) => { car.setPaint(p); };
events.on('shift-over', (res) => { state.mode = 'results'; sound.stopEngine(); sound.music('menu'); hud.showResults(res); });
events.on('knock', (p, sp) => { sound.thud(Math.min(1, sp / 20)); sound.scream(300 + Math.random() * 300); cam.shake = Math.max(cam.shake, 0.25); fx.text(p.pos.clone().add(new THREE.Vector3(0, 3, 0)), ['OOF!', 'BONK!', 'WHEEE!', 'MY SHOES!', 'RUDE!'][Math.floor(Math.random() * 5)], '#ffffff'); });
events.on('scream', () => sound.scream(500 + Math.random() * 200, 0.4));
events.on('knock', (p) => missions.oopsFee(p));
events.on('volume', () => sound.volumes());
events.on('thud', () => sound.thud(0.4));
events.on('angry', (p) => { if (p.pos.distanceTo(car.mesh.position) < 30) { sound.mumble(180); fx.text(p.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), ['HEY!', 'OI!', 'I\'M TELLING MOM', 'RUDE!!'][Math.floor(Math.random() * 4)], '#ff8a80'); } });
events.on('dizzy', (p) => fx.stars(p.pos));
events.on('prop-hit', (it) => { sound.clonk(it.kind); });
events.on('popup', (pos, text, color) => fx.text(pos, text, color));
events.on('sfx', (name, a) => sound[name] && sound[name](a));
events.on('shake', (s) => { cam.shake = Math.max(cam.shake, s); });

// chassis collisions: props, walls
car.chassis.addEventListener('collide', (e) => {
  const other = e.body, rel = Math.abs(e.contact.getImpactVelocityAlongNormal());
  if (other.userData && other.userData.prop) {
    const it = other.userData.prop;
    if (!it.hit) { it.hit = true; missions.chaos(it.points, it.kind, other.position); events.emit('prop-hit', it); }
  } else if (rel > 4) {
    cam.shake = Math.max(cam.shake, Math.min(0.6, rel * 0.04)); sound.crash(Math.min(1, rel / 15));
    const p = car.chassis.position; fx.sparks(new THREE.Vector3(p.x, p.y + 0.4, p.z), 12);
    missions.bump(rel);
  }
});

// ---------- loop ----------
let acc = 0, last = performance.now(), t = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.paused) { renderer.render(scene, camera); return; }
  tick(dt);
  renderer.render(scene, camera);
}
function tick(dt) {
  t += dt;
  const inp = state.mode === 'play' ? readInput() : { up: false, down: false, left: false, right: false, brake: true, boost: false };
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 4) { car.update(STEP, inp); physics.step(STEP); acc -= STEP; n++; }
  if (acc > 0.1) acc = 0;
  car.sync(); props.update(dt, t);
  crowd.update(dt, car, camera);
  missions.update(dt, t, inp);
  fx.update(dt, camera, props.sprays, car);
  sound.engine(car.speed, inp.up, car.boosting, car.drifting && car.grounded);
  if (car.flipT > 1.5) resetCar();
  updateCamera(dt);
  // sun & shadow follow the car
  const cp = car.mesh.position;
  sun.position.set(cp.x + 40, 80, cp.z + 25); sun.target.position.set(cp.x, 0, cp.z);
  sky.position.copy(camera.position);
  clouds.children.forEach((c, i) => { c.position.x += dt * (1 + i % 3); if (c.position.x > CITY.SIZE * 1.4) c.position.x = -CITY.SIZE * 0.4; });
  hud.update(dt, { car, missions, world, crowd, state });
}

function updateCamera(dt) {
  if (cam.freeze) return;
  const cp = car.mesh.position, f = car.forward.clone(); f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, 1); f.normalize();
  if (car.fSpeed < -1) f.negate();
  cam.orbit = THREE.MathUtils.lerp(cam.orbit, cam.orbitTarget, 0.1);
  const back = f.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), cam.orbit);
  const dist = cam.mode === 0 ? 8.5 + Math.min(4, car.speed * 0.12) : 16, height = cam.mode === 0 ? 4 + Math.min(2, car.speed * 0.05) : 12;
  const desired = cp.clone().addScaledVector(back, -dist).add(new THREE.Vector3(0, height, 0));
  if (state.mode === 'title') { const a = t * 0.15; desired.set(cp.x + Math.cos(a) * 14, cp.y + 6, cp.z + Math.sin(a) * 14); }
  cam.pos.lerp(desired, Math.min(1, dt * 4.5));
  const look = cp.clone().addScaledVector(f, state.mode === 'title' ? 0 : 4 + car.speed * 0.15).add(new THREE.Vector3(0, 1.2, 0));
  cam.look.lerp(look, Math.min(1, dt * 8));
  camera.position.copy(cam.pos);
  if (cam.shake > 0) { camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake; cam.shake = Math.max(0, cam.shake - dt * 1.5); }
  camera.lookAt(cam.look);
  const fov = 62 + Math.min(16, car.speed * 0.45) + (car.boosting ? 8 : 0);
  if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = THREE.MathUtils.lerp(camera.fov, fov, 0.08); camera.updateProjectionMatrix(); }
}

// start
document.getElementById('loading').style.display = 'none';
hud.showTitle();
if (BOT) hud.start(params.get('mode') || 'shift');
requestAnimationFrame(frame);
// test hook: run the game logic without rendering (used by the autopilot tests)
function sim(seconds) { for (let i = 0; i < seconds * 30; i++) { if (state.mode !== 'play') break; tick(1 / 30); } }
window.__hc = { car, missions, crowd, state, world, props, hud, sim, renderer, camera, cam, scene, THREE };
