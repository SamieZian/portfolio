// DOM HUD: title, garage, in-game HUD with minimap, pause, results, touch controls.
import { CITY } from './world.js';
import { PAINTS } from './vehicle.js';

const PRICES = { classic: 0, night: 250, sky: 500, disco: 900, gold: 1600 };
const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(save, events) {
    this.save = save; this.events = events; this.touch = {};
    this.isTouch = matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touch', this.isTouch);
    $('btn-shift').onclick = () => this.start('shift');
    $('btn-free').onclick = () => this.start('free');
    $('btn-rush').onclick = () => this.start('rush');
    $('btn-garage').onclick = () => this.showGarage(true);
    $('btn-garage-close').onclick = () => this.showGarage(false);
    $('btn-resume').onclick = () => this.onResume && this.onResume();
    $('btn-quit').onclick = () => this.onQuit && this.onQuit();
    $('btn-again').onclick = () => this.start(this.lastMode || 'shift');
    $('btn-menu').onclick = () => { this.hideAll(); this.showTitle(); };
    $('btn-share').onclick = () => this.share();
    $('btn-pause').onclick = () => this.onResume && this.onResume();
    ['music', 'sfx'].forEach(k => { const el = $('vol-' + k); el.value = save.data[k]; el.oninput = () => { save.data[k] = +el.value; save.save(); events.emit('volume'); }; });
    events.on('toast', (m) => this.toast(m));
    events.on('combo', (n, mult) => this.combo(n, mult));
    events.on('rider', (r) => { this.rider = r; });
    events.on('enter', () => { if (!$('title').hidden) this.start('shift'); else if (!$('results').hidden) this.start(this.lastMode || 'shift'); });
    this.mini = $('minimap'); this.mctx = this.mini.getContext('2d');
    this.buildMapBase();
  }
  start(mode) { this.lastMode = mode; this.hideAll(); $('hud').hidden = false; this.onStart && this.onStart(mode); }
  hideAll() { ['title', 'garage', 'pause', 'results'].forEach(id => $(id).hidden = true); }
  showTitle() {
    $('title').hidden = false; $('hud').hidden = true;
    $('t-best').textContent = '$' + this.save.data.best; $('t-rush').textContent = '$' + (this.save.data.bestRush || 0); $('t-wallet').textContent = '$' + this.save.data.cash;
  }
  showGarage(on) {
    $('garage').hidden = !on; $('title').hidden = on;
    if (!on) { this.showTitle(); return; }
    const d = this.save.data, list = $('paints'); list.innerHTML = '';
    $('g-wallet').textContent = '$' + d.cash;
    PAINTS.forEach(p => {
      const owned = d.paints.includes(p.id), sel = d.paint === p.id, price = PRICES[p.id];
      const card = document.createElement('button'); card.className = 'paint' + (sel ? ' sel' : '') + (!owned && d.cash < price ? ' locked' : '');
      card.innerHTML = `<i style="background:linear-gradient(180deg,#${p.roof.toString(16).padStart(6, '0')} 0 38%,#${p.body.toString(16).padStart(6, '0')} 38%)"></i><b>${p.name}</b><span>${sel ? 'DRIVING' : owned ? 'SELECT' : '$' + price}</span>`;
      card.onclick = () => {
        if (!owned) { if (d.cash < price) return; d.cash -= price; d.paints.push(p.id); }
        d.paint = p.id; this.save.save(); this.onPaint && this.onPaint(p); this.showGarage(true);
      };
      list.appendChild(card);
    });
  }
  showPause(on) { $('pause').hidden = !on; }
  showResults(r) {
    $('hud').hidden = true; $('results').hidden = false;
    $('r-title').innerHTML = r.mode === 'free' ? 'Nice <em>drive</em>' : r.isBest ? 'New <em>record</em>' : (r.mode === 'rush' ? 'Rush <em>over</em>' : 'Shift <em>over</em>');
    const cashEl = $('r-cash'); let v = 0; const tick = () => { v = Math.min(r.cash, v + Math.max(1, Math.ceil(r.cash / 40))); cashEl.textContent = '$' + v; if (v < r.cash) requestAnimationFrame(tick); }; tick();
    $('r-stats').innerHTML = `<li><b>${r.fares}</b>fares done</li><li><b>${r.lost}</b>riders lost</li><li><b>x${r.combo}</b>best chaos combo</li><li><b>${r.air.toFixed(1)}s</b>best air</li>`;
    $('r-best').textContent = (r.mode === 'rush' ? 'Best rush hour: $' : 'Best shift: $') + r.best + '  ·  Wallet: $' + r.wallet;
    this.lastResult = r;
  }
  share() {
    const r = this.lastResult; if (!r) return;
    const text = `I earned $${r.cash} in one Honk City shift (${r.fares} fares, x${r.combo} chaos combo). Beat me: ${location.origin}/games/honk-city/`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(text); this.toast('Copied! Paste it to a friend.'); }
  }
  toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  combo(n, mult) { const el = $('combo'); el.innerHTML = `CHAOS x${n}<small>${mult > 1 ? 'cash x' + mult : 'keep smashing!'}</small>`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  resize() {}
  // ---------- minimap ----------
  buildMapBase() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), k = S / CITY.SIZE;
    x.fillStyle = '#6fb04a'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#5a5a66';
    for (let i = 0; i <= CITY.N; i++) { const p = (i * CITY.CELL) * k; x.fillRect(p, 0, CITY.ROAD * k, S); x.fillRect(0, p, S, CITY.ROAD * k); }
    this.mapBase = c; this.mapK = k;
  }
  drawBlocks(world) {
    if (this.blocksDrawn) return; this.blocksDrawn = true;
    const x = this.mapBase.getContext('2d'), k = this.mapK;
    world.blocks.forEach(b => {
      x.fillStyle = { park: '#7cc45a', plaza: '#e8dcc8', stunt: '#ff8fa3', market: '#ffd6a5', garage: '#7cc45a' }[b.type] || '#f2e4cf';
      x.fillRect((b.x0 + 2) * k, (b.z0 + 2) * k, (CITY.BLOCK - 4) * k, (CITY.BLOCK - 4) * k);
      if (b.type === 'buildings') { x.fillStyle = '#c9b8e8'; x.fillRect((b.x0 + 6) * k, (b.z0 + 6) * k, (CITY.BLOCK - 12) * k, (CITY.BLOCK - 12) * k); }
    });
  }
  update(dt, g) {
    if ($('hud').hidden) return;
    const m = g.missions, car = g.car;
    this.drawBlocks(g.world);
    $('h-cash').textContent = '$' + Math.round(m.cash || 0);
    if (m.time === Infinity) $('h-time').textContent = 'FREE ROAM';
    else { const s = Math.max(0, Math.ceil(m.time)); $('h-time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); $('h-time').classList.toggle('low', s <= 20); }
    $('boost-fill').style.width = (car.boost * 100) + '%';
    $('speed').textContent = Math.round(car.speed * 3.6);
    // rider card
    const r = m.rider, card = $('rider');
    if (r) {
      card.className = 'card on'; $('rd-icon').textContent = r.kind.icon; $('rd-label').textContent = r.kind.label;
      $('rd-mood').style.width = (r.mood * 100) + '%'; $('rd-mood').style.background = r.mood < 0.35 ? '#ff3b5c' : r.mood < 0.65 ? '#ffd23f' : '#17b890';
      $('rd-time').textContent = Math.max(0, Math.ceil(r.timeLeft)) + 's';
      $('rd-tip').textContent = { nervous: 'Drive gently, no jumps!', thrill: 'Go fast, jump, drift!', rush: 'Fast! The clock is ticking', tourist: 'Nice and easy, enjoy the view' }[r.kind.type];
    } else { card.className = 'card'; $('rd-label').textContent = 'Find a passenger'; $('rd-tip').textContent = 'Follow the yellow arrow to a waving bean'; $('rd-icon').textContent = '🙋'; $('rd-mood').style.width = '0%'; $('rd-time').textContent = ''; }
    // minimap (north-up, centred on the car)
    const ctx = this.mctx, W = this.mini.width, k = this.mapK, cp = car.chassis.position, zoom = 2.2;
    ctx.save(); ctx.clearRect(0, 0, W, W);
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.translate(W / 2, W / 2); ctx.scale(zoom, zoom); ctx.translate(-cp.x * k, -cp.z * k);
    ctx.drawImage(this.mapBase, 0, 0);
    const dot = (x, z, col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x * k, z * k, r / zoom, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#2a1f3d'; ctx.lineWidth = 2 / zoom; ctx.stroke(); };
    m.fares.forEach(f => dot(f.x, f.z, '#ffd23f', 6));
    if (m.dest) dot(m.dest.x, m.dest.z, '#17b890', 8);
    ctx.restore();
    // car arrow in the middle
    const f = car.forward, a = Math.atan2(f.x, -f.z);
    ctx.save(); ctx.translate(W / 2, W / 2); ctx.rotate(a); ctx.fillStyle = '#ff5d7a'; ctx.strokeStyle = '#2a1f3d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // off-map target pointer on the rim
    const tgt = m.target();
    if (tgt) { const dx = (tgt.x - cp.x) * k * zoom, dz = (tgt.z - cp.z) * k * zoom, d = Math.hypot(dx, dz); if (d > W / 2 - 10) { const ux = dx / d, uz = dz / d; ctx.fillStyle = m.rider ? '#17b890' : '#ffd23f'; ctx.beginPath(); ctx.arc(W / 2 + ux * (W / 2 - 10), W / 2 + uz * (W / 2 - 10), 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#2a1f3d'; ctx.stroke(); } }
  }
  // ---------- touch controls ----------
  bindTouch(input, actions) {
    const bind = (id, key) => { const el = $(id); if (!el) return; const on = (e) => { e.preventDefault(); this.touch[key] = true; el.classList.add('down'); }; const off = (e) => { e.preventDefault(); this.touch[key] = false; el.classList.remove('down'); }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off); };
    bind('t-left', 'left'); bind('t-right', 'right'); bind('t-gas', 'up'); bind('t-brake', 'down'); bind('t-boost', 'boost'); bind('t-drift', 'brake');
    $('t-honk').addEventListener('pointerdown', (e) => { e.preventDefault(); actions.honk(); });
  }
}
