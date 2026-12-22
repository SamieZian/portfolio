// Trust Issues: game simulation (no DOM). Runs in the browser and in node tests.
// Every death leaves a solid body behind. Traps reset, bodies stay.
(function (root) {
  const T = 30;                       // tile size in px
  const G = 2100, MAXF = 950;         // gravity, max fall speed
  const RUN = 255, ACC = 2600, AIR = 1800, FRIC = 3200, JUMP = 650;
  const COY = 0.09, BUF = 0.12, DT = 1 / 120;
  const PW = 20, PH = 26;             // player and body size
  const STEP_UP = 11;                 // walk up small bumps (squished bodies)

  const aabb = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  class Sim {
    constructor(level) {
      this.L = level; this.corpses = []; this.deaths = 0; this.events = []; this.time = 0; this.flags = {};
      this.parse(); this.reset();
    }
    ev(type, o) { this.events.push(Object.assign({ type }, o || {})); }

    // ---------- level parsing ----------
    parse() {
      const rows = this.L.map; this.H = rows.length; this.W = rows[0].length;
      this.base = []; this.groupDefs = {}; this.spikeDefs = {}; this.crumbleDefs = []; this.doorDefs = []; this.signDefs = [];
      let signI = 0;
      for (let y = 0; y < this.H; y++) {
        const r = []; this.base.push(r);
        for (let x = 0; x < this.W; x++) {
          const c = rows[y][x] || '.'; let t = '.';
          if (c === '#') t = '#';
          else if (c === 'D') this.doorDefs.push({ x: x * T, y: (y - 1) * T, fake: false, hidden: false });
          else if (c === '^' || c === 'v') t = c;
          else if (c >= 'a' && c <= 'h') (this.groupDefs[c] = this.groupDefs[c] || { cells: [], hidden: false }).cells.push([x, y]);
          else if (c >= '1' && c <= '4') (this.groupDefs[c] = this.groupDefs[c] || { cells: [], hidden: true }).cells.push([x, y]);
          else if (c >= 'A' && c <= 'H') (this.spikeDefs[c] = this.spikeDefs[c] || { cells: [], dir: 'up' }).cells.push([x, y]);
          else if (c >= 'W' && c <= 'Z') (this.spikeDefs[c] = this.spikeDefs[c] || { cells: [], dir: 'down' }).cells.push([x, y]);
          else if (c === '~') this.crumbleDefs.push([x, y]);
          else if (c === 'P') this.start = { x: x * T + (T - PW) / 2, y: (y + 1) * T - PH };
          else if (c === 'S') { const s = (this.L.signs || [])[signI++]; if (s) this.signDefs.push({ x: x * T, y: y * T, text: s }); }
          r.push(t);
        }
      }
      (this.L.doors || []).forEach((d, i) => { if (this.doorDefs[i]) Object.assign(this.doorDefs[i], d); });
    }

    // ---------- per-attempt state ----------
    reset() {
      this.groups = {};
      for (const k in this.groupDefs) {
        const d = this.groupDefs[k];
        this.groups[k] = { key: k, cells: d.cells, ox: 0, oy: 0, vy: 0, state: d.hidden ? 'hidden' : 'solid', move: null, pop: 0 };
      }
      this.spikes = {};
      for (const k in this.spikeDefs) this.spikes[k] = { key: k, cells: this.spikeDefs[k].cells, dir: this.spikeDefs[k].dir, shown: false, anim: 0 };
      this.crumbles = this.crumbleDefs.map(([x, y]) => ({ x, y, t: -1, state: 'solid', oy: 0, vy: 0 }));
      this.doors = this.doorDefs.map(d => ({ x: d.x, y: d.y, w: T, h: 2 * T, fake: !!d.fake, hidden: !!d.hidden, move: null }));
      this.plates = (this.L.plates || []).map(p => ({ x: p.x, y: p.y, g: p.g, pressed: false }));
      this.saws = []; this.queues = []; this.says = [];
      this.fired = (this.L.triggers || []).map(() => false);
      this.p = { x: this.start.x, y: this.start.y, w: PW, h: PH, vx: 0, vy: 0, ground: false, coy: 0, buf: 0, face: 1, dead: false, deadT: 0, won: false, air: 0 };
      this.attemptT = 0; this.shake = 0;
      // persistent changes from earlier deaths (e.g. a door that reveals itself)
      for (const k in this.flags) if (this.flags[k]) this.run(this.flags[k], false);
      // settle bodies into the reset level
      this.corpses = this.corpses.filter(c => {
        if (Math.abs(c.x - this.start.x) < 34 && Math.abs(c.y - this.start.y) < 40) return false;
        return this.unstick(c, 70);
      });
      if (this.L.onStart) this.queues.push({ acts: this.L.onStart, i: 0, wait: 0 });
    }

    // ---------- geometry ----------
    cell(x, y) {
      if (x < 0 || x >= this.W) return '#';
      if (y < 0 || y >= this.H) return '.';
      return this.base[y][x];
    }
    groupRects(g) { return g.cells.map(([cx, cy]) => ({ x: cx * T + g.ox, y: cy * T + g.oy, w: T, h: T, g })); }
    solidGroup(g) { return g.state === 'solid' || g.state === 'falling' || g.state === 'moving'; }
    spikeRect(cx, cy, dir, forBody) {
      // bodies rest on spike tips; the player gets a smaller, fairer hitbox
      if (forBody) return dir === 'up' ? { x: cx * T, y: cy * T + T * 0.45, w: T, h: T * 0.55 } : { x: cx * T, y: cy * T, w: T, h: T * 0.55 };
      return dir === 'up' ? { x: cx * T + 5, y: cy * T + 15, w: T - 10, h: T - 15 } : { x: cx * T + 5, y: cy * T, w: T - 10, h: 15 };
    }
    // first solid rect overlapping body b (excluding group ex and body self)
    hit(b, ex) {
      const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.001) / T), y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.001) / T);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = this.cell(x, y);
        if (c === '#') return { x: x * T, y: y * T, w: T, h: T };
        if (b.isCorpse && (c === '^' || c === 'v')) { const r = this.spikeRect(x, y, c === '^' ? 'up' : 'down', true); if (aabb(b, r) && this.fromAbove(b, r)) return r; }
      }
      if (b.isCorpse) for (const k in this.spikes) { const s = this.spikes[k]; if (!s.shown) continue; for (const [cx, cy] of s.cells) { const r = this.spikeRect(cx, cy, s.dir, true); if (aabb(b, r) && this.fromAbove(b, r)) return r; } }
      for (const k in this.groups) { const g = this.groups[k]; if (g === ex || !this.solidGroup(g)) continue; for (const r of this.groupRects(g)) if (aabb(b, r)) return r; }
      for (const c of this.crumbles) { if (c.state === 'gone') continue; const r = { x: c.x * T, y: c.y * T + c.oy, w: T, h: T }; if (aabb(b, r)) return r; }
      for (const c of this.corpses) { if (c === b) continue; if (aabb(b, c)) return c; }
      return null;
    }
    fromAbove(b, r) { return b._pb === undefined || b._pb <= r.y + 1; }
    move(b, dx, dy, ex) {
      const res = { x: false, y: false, ground: false, hitR: null };
      if (dx) {
        b.x += dx; let r = this.hit(b, ex);
        if (r && b.ground && !b.isCorpse && r.y >= b.y + b.h - STEP_UP) {    // step up onto small bumps
          const oy = b.y; b.y = r.y - b.h - 0.01; if (this.hit(b, ex)) b.y = oy; else r = null;
        }
        for (let k = 0; r && k < 3; k++) { b.x = dx > 0 ? r.x - b.w : r.x + r.w; res.x = true; r = this.hit(b, ex); }
      }
      if (dy) {
        b.y += dy; let r = this.hit(b, ex);
        for (let k = 0; r && k < 3; k++) { if (dy > 0) { b.y = r.y - b.h; res.ground = true; } else b.y = r.y + r.h; res.y = true; res.hitR = r; r = this.hit(b, ex); }
      }
      return res;
    }
    unstick(b, max) { b._pb = undefined; let k = 0; while (this.hit(b) && k < max) { b.y -= 1; k++; } return !this.hit(b); }

    // ---------- scripting ----------
    run(acts, record) { this.queues.push({ acts, i: 0, wait: 0 }); }
    doAct(a) {
      const [op] = a;
      if (op === 'fall') { const g = this.groups[a[1]]; if (g && g.state !== 'gone') { g.state = 'falling'; g.vy = 0; g.move = null; this.ev('rumble'); } }
      else if (op === 'hide') { const g = this.groups[a[1]]; if (g) { g.state = 'gone'; this.ev('poof', { g: a[1] }); } }
      else if (op === 'show') { const g = this.groups[a[1]]; if (g) { g.state = 'solid'; g.pop = 1; this.ev('pop'); } }
      else if (op === 'spike') { const s = this.spikes[a[1]]; if (s && !s.shown) { s.shown = true; this.ev('spike', { cells: s.cells }); } }
      else if (op === 'unspike') { const s = this.spikes[a[1]]; if (s) s.shown = false; }
      else if (op === 'move') { const g = this.groups[a[1]]; if (g && g.state !== 'gone') { g.state = 'moving'; g.move = { tx: g.ox + a[2] * T, ty: g.oy + a[3] * T, sp: a[4] * T }; if (a[4] > 10) this.ev('slam'); else this.ev('rumble'); } }
      else if (op === 'door') { const d = this.doors[a[4] || 0]; if (d) { d.move = { tx: d.x + a[1] * T, ty: d.y + a[2] * T, sp: a[3] * T }; this.ev('door-run'); } }
      else if (op === 'showdoor') { const d = this.doors[a[1]]; if (d) { d.hidden = false; this.ev('pop'); } }
      else if (op === 'fake') { const d = this.doors[a[1] || 0]; if (d) d.fake = true; }
      else if (op === 'saw') this.saws.push({ x: a[1] * T, y: a[2] * T, vx: a[3] * T, vy: a[4] * T, r: (a[5] || 0.55) * T, bounce: !!a[6], rot: 0 }), this.ev('saw');
      else if (op === 'say') this.says.push({ text: a[1], t: a[2] || 2.2, age: 0 }), this.ev('say', { text: a[1] });
      else if (op === 'shake') this.shake = Math.max(this.shake, a[1] || 6);
    }
    stepQueues(dt) {
      for (const q of this.queues) {
        if (q.wait > 0) { q.wait -= dt; continue; }
        while (q.i < q.acts.length) {
          const a = q.acts[q.i++];
          if (a[0] === 'wait') { q.wait = a[1]; break; }
          this.doAct(a);
        }
      }
      this.queues = this.queues.filter(q => q.i < q.acts.length || q.wait > 0);
    }

    // ---------- moving solids ----------
    bodiesOn(rects) {
      const out = [];
      for (const b of [...this.corpses, this.p]) {
        if (b === this.p && b.dead) continue;
        for (const r of rects) if (Math.abs(b.y + b.h - r.y) < 2.5 && b.x + b.w > r.x + 1 && b.x < r.x + r.w - 1) { out.push(b); break; }
      }
      return out;
    }
    // move a group by (dx, dy), pushing bodies. Returns false if a body blocked it.
    pushGroup(g, dx, dy) {
      const riders = dx || dy < 0 ? this.bodiesOn(this.groupRects(g)) : [];
      g.ox += dx; g.oy += dy;
      const rects = this.groupRects(g);
      const over = (b) => rects.some(r => aabb(b, r));
      for (const c of this.corpses) {
        if (riders.includes(c) || !over(c)) continue;
        this.move(c, dx, dy, g);
        if (over(c)) { g.ox -= dx; g.oy -= dy; return false; }
        if (dy > 0 && !c.flat && this.squashCheck(c, g)) { g.ox -= dx; g.oy -= dy; return false; }
      }
      const p = this.p;
      if (!p.dead && !riders.includes(p) && over(p)) {
        this.move(p, dx, dy, g);
        if (over(p)) { this.kill('squish'); return true; }
      }
      for (const b of riders) { this.move(b, dx, 0, g); if (dy < 0) { b.y += dy; if (this.hit(b, g) || over(b)) { b.y -= dy; if (b === p) this.kill('squish'); } } }
      return true;
    }
    squashCheck() { return false; }
    stepGroups(dt) {
      for (const k in this.groups) {
        const g = this.groups[k];
        if (g.pop > 0) g.pop = Math.max(0, g.pop - dt * 4);
        if (g.state === 'falling') {
          g.vy = Math.min(g.vy + G * 1.15 * dt, 1500); const dy = g.vy * dt;
          // landed on the level?
          g.oy += dy;
          const blocked = this.groupRects(g).some(r => { const t = { x: r.x + 1, y: r.y, w: r.w - 2, h: r.h }; const h = this.hitStatic(t, g); return h; });
          g.oy -= dy;
          if (blocked) { g.state = 'solid'; g.vy = 0; g.oy = Math.round(g.oy); this.ev('thud', { x: g.cells[0][0] * T + g.ox, y: g.cells[0][1] * T + g.oy }); this.shake = Math.max(this.shake, 5); continue; }
          if (!this.pushGroup(g, 0, dy)) { g.state = 'solid'; g.vy = 0; this.ev('thud'); continue; }
          if (g.oy > (this.H + 2) * T) g.state = 'gone';
        } else if (g.state === 'moving' && g.move) {
          const m = g.move, ddx = m.tx - g.ox, ddy = m.ty - g.oy, d = Math.hypot(ddx, ddy), s = Math.min(d, m.sp * dt);
          if (d < 0.01) { g.move = null; g.state = 'solid'; continue; }
          const ok = this.pushGroup(g, ddx / d * s, ddy / d * s);
          if (!ok) { g.move = null; g.state = 'solid'; this.ev('thud'); this.shake = Math.max(this.shake, 4); }
          else if (Math.hypot(m.tx - g.ox, m.ty - g.oy) < 0.01) { g.move = null; g.state = 'solid'; if (m.sp > 10 * T) { this.shake = Math.max(this.shake, 6); this.ev('thud'); } }
        }
      }
    }
    hitStatic(b, ex) {
      const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.001) / T), y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.001) / T);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.cell(x, y) === '#') return true;
      for (const k in this.groups) { const g = this.groups[k]; if (g === ex || g.state !== 'solid') continue; for (const r of this.groupRects(g)) if (aabb(b, r)) return true; }
      return false;
    }

    // ---------- main step ----------
    step(inp) {
      const dt = DT; this.time += dt; this.attemptT += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
      this.says.forEach(s => s.age += dt); this.says = this.says.filter(s => s.age < s.t);
      const p = this.p;
      if (p.won) return;
      if (p.dead) { p.deadT -= dt; this.stepWorld(dt); if (p.deadT <= 0) this.respawn(); return; }
      this.stepQueues(dt);
      this.stepWorld(dt);
      if (p.dead) return;
      // --- player ---
      const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      if (dir) p.face = dir;
      const target = dir * RUN, acc = p.ground ? (dir ? ACC : FRIC) : AIR;
      if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
      p.vy = Math.min(p.vy + G * dt * (!inp.jump && p.vy < 0 ? 2.4 : 1), MAXF);
      p.coy = p.ground ? COY : p.coy - dt;
      p.buf = inp.jumpPressed ? BUF : p.buf - dt;
      if (p.buf > 0 && p.coy > 0) { p.vy = -JUMP; p.buf = 0; p.coy = 0; p.ground = false; this.ev('jump', { x: p.x + PW / 2, y: p.y + PH }); }
      const wasGround = p.ground, vyBefore = p.vy;
      const res = this.move(p, p.vx * dt, p.vy * dt);
      if (res.x) p.vx = 0;
      if (res.y) { if (p.vy < 0) this.ev('bonk'); p.vy = 0; }
      p.ground = res.ground;
      if (p.ground && !wasGround && vyBefore > 200) this.ev('land', { x: p.x + PW / 2, y: p.y + PH, v: vyBefore });
      p.air = p.ground ? 0 : p.air + dt;
      // --- hazards ---
      if (p.y > this.H * T + 40) return this.kill('fall');
      if (this.touchSpikes(p)) return this.kill('spike');
      for (const s of this.saws) if (this.circleHit(s, p)) return this.kill('saw');
      // --- doors ---
      for (const d of this.doors) {
        if (d.hidden) continue;
        const inner = { x: d.x + 6, y: d.y + 10, w: d.w - 12, h: d.h - 10 };
        if (aabb(p, inner)) {
          if (d.fake) { this.ev('fake', { x: d.x, y: d.y }); return this.kill('fake'); }
          if (!d.move) { p.won = true; this.ev('win', { x: d.x + T / 2, y: d.y + T }); return; }
        }
      }
      // --- triggers ---
      const cx = (p.x + PW / 2) / T, cy = (p.y + PH / 2) / T;
      (this.L.triggers || []).forEach((tr, i) => {
        if (this.fired[i]) return;
        if (cx >= tr.x[0] && cx < tr.x[1] + 1 && (!tr.y || (cy >= tr.y[0] && cy < tr.y[1] + 1))) { this.fired[i] = true; this.run(tr.do); }
      });
    }
    stepWorld(dt) {
      this.stepGroups(dt);
      // spikes animate up
      for (const k in this.spikes) { const s = this.spikes[k]; s.anim = s.shown ? Math.min(1, s.anim + dt * 14) : 0; }
      // crumbling tiles
      for (const c of this.crumbles) {
        if (c.state === 'solid') {
          if (c.t < 0 && this.bodiesOn([{ x: c.x * T, y: c.y * T, w: T, h: T }]).length) { c.t = 0.32; this.ev('crack', { x: c.x * T + T / 2, y: c.y * T }); }
          if (c.t >= 0) { c.t -= dt; if (c.t <= 0) { c.state = 'falling'; } }
        } else if (c.state === 'falling') { c.vy += G * dt; c.oy += c.vy * dt; if (c.oy > this.H * T) c.state = 'gone'; }
      }
      // doors
      for (const d of this.doors) if (d.move) {
        const m = d.move, dx = m.tx - d.x, dy = m.ty - d.y, dd = Math.hypot(dx, dy), s = Math.min(dd, m.sp * dt);
        if (dd < 0.5) { d.x = m.tx; d.y = m.ty; d.move = null; } else { d.x += dx / dd * s; d.y += dy / dd * s; }
      }
      // saws
      for (const s of this.saws) {
        s.rot += dt * 14;
        const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
        const box = (x, y) => ({ x: x - s.r * 0.8, y: y - s.r * 0.8, w: s.r * 1.6, h: s.r * 1.6, isCorpse: true });
        if (s.bounce) {
          if (s.vx && this.hit(box(nx, s.y))) s.vx = -s.vx; else s.x = nx;
          if (s.vy && this.hit(box(s.x, ny))) s.vy = -s.vy; else s.y = ny;
        } else { s.x = nx; s.y = ny; if (this.hitStatic(box(nx, ny))) s.dead = true; }
        if (s.x < -60 || s.x > this.W * T + 60 || s.y > this.H * T + 60 || s.y < -60) s.dead = true;
      }
      this.saws = this.saws.filter(s => !s.dead);
      // plates
      for (const pl of this.plates) {
        const zone = { x: pl.x * T + 2, y: (pl.y + 1) * T - 8, w: T - 4, h: 8 };
        const was = pl.pressed;
        pl.pressed = [...this.corpses, this.p].some(b => !(b === this.p && b.dead) && b.x < zone.x + zone.w && b.x + b.w > zone.x && b.y + b.h > zone.y && b.y + b.h <= zone.y + zone.h + 1);
        const g = this.groups[pl.g];
        if (g) {
          if (pl.pressed && g.state === 'solid') { g.state = 'gone'; this.ev('gate', { open: true }); }
          else if (!pl.pressed && g.state === 'gone') {
            const rects = this.groupRects(g);
            if (![...this.corpses, this.p].some(b => rects.some(r => aabb(b, r)))) { g.state = 'solid'; this.ev('gate', { open: false }); }
          }
        }
        if (pl.pressed !== was) this.ev('plate', { on: pl.pressed });
      }
      // bodies
      for (const c of this.corpses) {
        c.vy = Math.min(c.vy + G * dt, MAXF); c._pb = c.y + c.h;
        const r = this.move(c, 0, c.vy * dt);
        if (r.y) { if (c.vy > 300) this.ev('plop', { x: c.x + c.w / 2, y: c.y + c.h }); c.vy = 0; }
        if (c.y > this.H * T + 60) c.gone = true;
      }
      this.corpses = this.corpses.filter(c => !c.gone);
    }
    touchSpikes(p) {
      const x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w - 0.001) / T), y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h - 0.001) / T);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = this.cell(x, y);
        if ((c === '^' || c === 'v') && aabb(p, this.spikeRect(x, y, c === '^' ? 'up' : 'down'))) return true;
      }
      for (const k in this.spikes) { const s = this.spikes[k]; if (s.anim < 0.5) continue; for (const [cx, cy] of s.cells) if (aabb(p, this.spikeRect(cx, cy, s.dir))) return true; }
      return false;
    }
    circleHit(s, b) {
      const nx = Math.max(b.x, Math.min(s.x, b.x + b.w)), ny = Math.max(b.y, Math.min(s.y, b.y + b.h));
      return (nx - s.x) ** 2 + (ny - s.y) ** 2 < (s.r * 0.88) ** 2;
    }
    kill(cause) {
      const p = this.p; if (p.dead || p.won) return;
      p.dead = true; p.deadT = 0.75; p.cause = cause; this.deaths++;
      this.ev('death', { cause, x: p.x + PW / 2, y: p.y + PH / 2, n: this.deaths });
      this.shake = 9;
      if (cause !== 'fall') {
        const flat = cause === 'squish';
        const c = flat ? { x: p.x - 5, y: p.y + PH - 10, w: 30, h: 10, flat: true } : { x: p.x, y: p.y, w: PW, h: PH };
        Object.assign(c, { vx: 0, vy: 0, isCorpse: true, n: this.deaths, cause, face: p.face });
        if (flat) { // slide the pancake down to the floor
          for (let k = 0; k < 40 && !this.hit(c); k++) c.y += 1;
          c.y -= 1;
        }
        if (this.unstick(c, 50)) this.corpses.push(c);
        if (this.corpses.length > 60) this.corpses.shift();
      }
      const ad = (this.L.afterDeath || []).find(a => a.cause === cause);
      if (ad) this.flags[cause] = ad.do;
    }
    respawn() { this.reset(); this.ev('respawn'); }
    clearBodies() { this.corpses = []; this.ev('clear'); }
  }
  Sim.T = T; Sim.DT = DT; Sim.PW = PW; Sim.PH = PH;
  root.TISim = Sim;
  if (typeof module !== 'undefined') module.exports = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
