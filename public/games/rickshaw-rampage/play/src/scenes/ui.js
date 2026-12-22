// HUD: timer, progress track with ghost, passenger fear portraits, touch controls, pause and result screens.
window.RR = window.RR || {};

RR.UIScene = class extends Phaser.Scene {
  constructor() { super('UI'); }
  init(data) { this.g = data.game; }

  create() {
    const g = this.g, lvl = g.level;
    this.input.addPointer(3);
    this.isTouch = this.sys.game.device.input.touch;
    // ---- top-left: name + timer ----
    this.hudL = this.add.container(16, 14);
    const pillG = this.add.graphics();
    pillG.fillStyle(0x2a1f3d, 0.85); pillG.fillRoundedRect(0, 0, 230, 84, 18);
    this.nameText = this.add.text(14, 8, g.isDaily ? 'DAILY RIDE' : lvl.id + '. ' + lvl.name.toUpperCase(), { fontFamily: RR.FONT, fontSize: '17px', color: '#ffd23f' });
    this.timeText = this.add.text(14, 30, '0.0', { fontFamily: RR.FONT, fontSize: '36px', color: '#ffffff' });
    this.starIcon = this.add.image(196, 50, 'star_on').setScale(0.5 / RR.R);
    this.targetText = this.add.text(178, 70, lvl.target + 's', { fontFamily: RR.FONT2, fontSize: '13px', color: '#ffffff', fontStyle: '600' }).setOrigin(0.5, 0);
    this.hudL.add([pillG, this.nameText, this.timeText, this.starIcon, this.targetText]);
    // ---- progress track ----
    this.track = this.add.graphics();
    this.trackIcon = this.add.image(0, 0, 'head_driver').setScale(0.9 / RR.R);
    this.ghostIcon = this.add.image(0, 0, 'ghost_rk').setScale(0.3 / RR.R).setAlpha(0.7).setVisible(!!g.ghost);
    this.flagIcon = this.add.image(0, 0, 'flag').setScale(0.25 / RR.R).setOrigin(0.1, 1);
    // ---- passenger portraits ----
    this.portraits = g.vehicle.passengers.map(p => {
      const c = this.add.container(0, 0);
      const ring = this.add.graphics();
      const head = this.add.image(0, 2, 'head_' + p.cast.id).setScale(1.45 / RR.R);
      const eyes = this.add.image(3, 0, 'eyes_open').setScale(1.45 / RR.R);
      const mouth = this.add.image(3, 10, 'mouth_smile').setScale(1.45 / RR.R);
      const x = this.add.text(0, 2, '✕', { fontFamily: RR.FONT, fontSize: '34px', color: '#ff3b5c', stroke: '#2a1f3d', strokeThickness: 6 }).setOrigin(0.5).setVisible(false);
      c.add([ring, head, eyes, mouth, x]);
      return { p, c, ring, eyes, mouth, x, shownFear: 0 };
    });
    // ---- buttons ----
    this.pauseBtn = RR.button(this, 0, 0, 54, 48, 'II', 0x5a4e8c, () => g.togglePause(), { size: 20 });
    // ---- touch controls ----
    this.pointers = { gas: new Set(), brake: new Set() };
    this.brakeBtn = this.makePedal('BRAKE', 0xff5d5d, 'brake');
    this.gasBtn = this.makePedal('GAS', 0x17b890, 'gas');
    this.honkBtn = this.makeRound('HONK', 0xffd23f, 44, () => g.honk());
    this.input.on('pointerup', p => this.release(p));
    this.input.on('pointerupoutside', p => this.release(p));
    [this.brakeBtn, this.gasBtn].forEach(b => b.setVisible(this.isTouch));
    // ---- start tip ----
    this.tip = this.add.container(0, 0);
    const tg = this.add.graphics();
    const keys = this.isTouch ? 'Hold GAS to start' : 'Hold →  to start    ←  brake    ↑↓  lean    SPACE  honk    R  restart';
    const tt = this.add.text(0, -14, lvl.tip, { fontFamily: RR.FONT2, fontSize: '20px', color: '#ffffff', align: 'center', wordWrap: { width: 520 }, fontStyle: '600' }).setOrigin(0.5);
    const tk = this.add.text(0, tt.height / 2 + 6, keys, { fontFamily: RR.FONT, fontSize: '16px', color: '#ffd23f', align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5, 0);
    const hh = tt.height + tk.height + 46, ww = Math.max(tt.width, tk.width) + 60;
    tg.fillStyle(0x2a1f3d, 0.88); tg.fillRoundedRect(-ww / 2, -tt.height / 2 - 30, ww, hh, 22);
    this.tip.add([tg, tt, tk]);
    this.tweens.add({ targets: this.tip, scale: { from: 0.85, to: 1 }, duration: 300, ease: 'Back.easeOut' });

    this.panel = null; this.pausePanel = null;
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  makePedal(label, color, key) {
    const c = this.add.container(0, 0), gr = this.add.graphics(), r = 62;
    const draw = (down) => {
      gr.clear();
      gr.fillStyle(0x2a1f3d, 0.5); gr.fillCircle(0, 6, r);
      gr.fillStyle(color, down ? 0.95 : 0.6); gr.fillCircle(0, down ? 4 : 0, r);
      gr.lineStyle(5, 0x2a1f3d, 0.9); gr.strokeCircle(0, down ? 4 : 0, r);
      gr.lineStyle(3, 0xffffff, 0.35); gr.beginPath(); gr.arc(0, down ? 4 : 0, r - 10, Math.PI * 1.15, Math.PI * 1.75); gr.strokePath();
    };
    draw(false);
    const t = this.add.text(0, 0, label, { fontFamily: RR.FONT, fontSize: '22px', color: '#ffffff', stroke: '#2a1f3d', strokeThickness: 5 }).setOrigin(0.5);
    c.add([gr, t]); c.setSize(r * 2, r * 2);
    c.setInteractive(new Phaser.Geom.Circle(r, r, r + 10), Phaser.Geom.Circle.Contains);
    c.on('pointerdown', p => { RR.Audio.unlock(); this.pointers[key].add(p.id); this.g.touch[key] = true; draw(true); });
    c.on('pointerout', p => { this.pointers[key].delete(p.id); if (!this.pointers[key].size) { this.g.touch[key] = false; draw(false); } });
    c.draw = draw; return c;
  }
  makeRound(label, color, r, fn) {
    const c = this.add.container(0, 0), gr = this.add.graphics();
    gr.fillStyle(0x2a1f3d, 0.6); gr.fillCircle(0, 5, r); gr.fillStyle(color, 0.95); gr.fillCircle(0, 0, r); gr.lineStyle(4, 0x2a1f3d, 1); gr.strokeCircle(0, 0, r);
    const t = this.add.text(0, 0, label, { fontFamily: RR.FONT, fontSize: '17px', color: '#2a1f3d' }).setOrigin(0.5);
    c.add([gr, t]); c.setSize(r * 2, r * 2);
    c.setInteractive(new Phaser.Geom.Circle(r, r, r + 6), Phaser.Geom.Circle.Contains);
    c.on('pointerdown', () => { RR.Audio.unlock(); this.tweens.add({ targets: c, scale: 0.88, duration: 60, yoyo: true }); fn(); });
    return c;
  }
  release(p) {
    ['gas', 'brake'].forEach(k => { this.pointers[k].delete(p.id); if (!this.pointers[k].size && this.g.touch[k]) { this.g.touch[k] = false; (k === 'gas' ? this.gasBtn : this.brakeBtn).draw(false); } });
  }

  layout() {
    const W = this.scale.width, H = this.scale.height, small = W < 640;
    this.hudL.setScale(small ? 0.8 : 1);
    this.pauseBtn.setPosition(W - 42, 38);
    const n = this.portraits.length, ps = small ? 50 : 58;
    this.portraits.forEach((pt, i) => pt.c.setPosition(small ? 30 + i * ps : W - 100 - (n - 1 - i) * ps, small ? 108 : 42).setScale(small ? 0.85 : 1));
    this.trackY = small ? 150 : 34;
    this.trackX0 = small ? 20 : 270; this.trackX1 = small ? W - 20 : W - 120 - n * ps;
    const pedalY = H - 84;
    this.brakeBtn.setPosition(88, pedalY); this.gasBtn.setPosition(W - 88, pedalY);
    const portrait = H > W;
    this.honkBtn.setPosition(this.isTouch ? (portrait ? W - 88 : W - 210) : W - 60, this.isTouch ? (portrait ? H - 206 : H - 62) : H - 60);
    this.tip.setPosition(W / 2, H * 0.3).setScale(Math.min(1, (W - 20) / 620));
    if (this.panel) this.panel.setPosition(W / 2, H / 2);
    if (this.pausePanel) this.pausePanel.setPosition(W / 2, H / 2);
  }

  hideTip() { if (this.tip.visible) this.tweens.add({ targets: this.tip, alpha: 0, y: this.tip.y - 30, duration: 250, onComplete: () => this.tip.setVisible(false) }); }

  update() {
    const g = this.g, v = g.vehicle; if (!v) return;
    this.timeText.setText(g.elapsed.toFixed(1));
    const late = g.elapsed > g.level.target;
    this.starIcon.setTexture(late ? 'star_off' : 'star_on');
    this.timeText.setColor(late ? '#ffb3b3' : '#ffffff');
    // progress track
    const tr = this.track, x0 = this.trackX0, x1 = this.trackX1, y = this.trackY, fx = g.data_.finishX, sx = g.data_.startX;
    const u = Phaser.Math.Clamp((v.chassis.position.x - sx) / (fx - sx), 0, 1);
    tr.clear(); tr.fillStyle(0x2a1f3d, 0.7); tr.fillRoundedRect(x0 - 6, y - 7, x1 - x0 + 12, 14, 7);
    tr.fillStyle(0xffd23f, 1); tr.fillRoundedRect(x0, y - 3, (x1 - x0) * u, 6, 3);
    this.trackIcon.setPosition(x0 + (x1 - x0) * u, y);
    this.flagIcon.setPosition(x1 - 2, y + 4);
    const gp = g.ghostProgress();
    if (gp != null) this.ghostIcon.setPosition(x0 + (x1 - x0) * Phaser.Math.Clamp((gp - sx) / (fx - sx), 0, 1), y - 14);
    // portraits mirror each passenger's face and fear
    this.portraits.forEach(pt => {
      const p = pt.p;
      pt.shownFear = Phaser.Math.Linear(pt.shownFear, p.seated ? Math.min(1, p.fear) : 1, 0.2);
      const f = pt.shownFear, col = f < 0.4 ? 0x17b890 : f < 0.7 ? 0xffd23f : 0xff3b5c;
      pt.ring.clear(); pt.ring.fillStyle(0x2a1f3d, 0.85); pt.ring.fillCircle(0, 0, 24);
      pt.ring.lineStyle(6, 0x4a3f6a, 1); pt.ring.beginPath(); pt.ring.arc(0, 0, 21, -Math.PI / 2, Math.PI * 1.5); pt.ring.strokePath();
      pt.ring.lineStyle(6, col, 1); pt.ring.beginPath(); pt.ring.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); pt.ring.strokePath();
      if (p.seated) { pt.eyes.setTexture(p.ch.eyes.texture.key); pt.mouth.setTexture(p.ch.mouth.texture.key); pt.c.rotation = f > 0.75 ? (Math.random() - 0.5) * 0.35 : 0; }
      else { pt.x.setVisible(true); pt.eyes.setTexture('eyes_dizzy'); pt.mouth.setTexture('mouth_wobbly'); pt.c.setAlpha(0.6); }
    });
  }

  flashPortrait(p) {
    const pt = this.portraits.find(x => x.p === p); if (!pt) return;
    this.tweens.add({ targets: pt.c, scale: 1.5, duration: 120, yoyo: true, repeat: 1 });
  }

  toastAchievement(a) {
    const W = this.scale.width;
    const c = this.add.container(W / 2, -60).setDepth(300);
    const gr = this.add.graphics(); gr.fillStyle(0x2a1f3d, 0.95); gr.fillRoundedRect(-200, -32, 400, 64, 18); gr.lineStyle(3, 0xffd23f, 1); gr.strokeRoundedRect(-200, -32, 400, 64, 18);
    const st = this.add.image(-166, 0, 'star_on').setScale(0.6 / RR.R);
    const t1 = this.add.text(-136, -20, 'ACHIEVEMENT: ' + a.name.toUpperCase(), { fontFamily: RR.FONT, fontSize: '18px', color: '#ffd23f' });
    const t2 = this.add.text(-136, 4, a.desc, { fontFamily: RR.FONT2, fontSize: '14px', color: '#ffffff', fontStyle: '500' });
    c.add([gr, st, t1, t2]);
    this.tweens.add({ targets: c, y: 120, duration: 350, ease: 'Back.easeOut', hold: 2200, yoyo: true, onComplete: () => c.destroy() });
  }

  // ---------------- pause ----------------
  showPause(on) {
    if (!on) { if (this.pausePanel) { this.pausePanel.destroy(); this.pausePanel = null; } return; }
    const g = this.g, W = this.scale.width, H = this.scale.height;
    const c = this.add.container(W / 2, H / 2).setDepth(200);
    const shade = this.add.rectangle(0, 0, 4000, 4000, 0x1a1430, 0.55).setInteractive();
    c.add([shade, RR.panel(this, 420, 470), RR.title(this, 0, -190, 'PAUSED', 46)]);
    c.add(RR.button(this, 0, -110, 280, 62, 'RESUME', 0x17b890, () => g.togglePause(), { size: 26 }));
    c.add(RR.button(this, 0, -34, 280, 58, 'RESTART', 0xff9f1c, () => g.restart()));
    c.add(RR.button(this, 0, 38, 280, 58, g.isDaily ? 'MENU' : 'LEVELS', 0x5a4e8c, () => g.goTo(g.isDaily ? 'Menu' : 'LevelSelect', { world: g.level.world })));
    c.add(this.slider(-150, 120, 'MUSIC', 'music'));
    c.add(this.slider(-150, 175, 'SOUND', 'sfx'));
    const s = Math.min(1, (W - 20) / 420, (H - 20) / 490); c.setScale(s);
    this.pausePanel = c;
  }
  slider(x, y, label, key) {
    const c = this.add.container(x, y), w = 190;
    const t = this.add.text(0, 0, label, { fontFamily: RR.FONT, fontSize: '20px', color: '#2a1f3d' }).setOrigin(0, 0.5);
    const gr = this.add.graphics();
    const knob = this.add.circle(0, 0, 14, 0xffd23f).setStrokeStyle(4, 0x2a1f3d);
    const set = v => { v = Phaser.Math.Clamp(v, 0, 1); RR.Audio.setVolume(key, v); gr.clear(); gr.fillStyle(0x2a1f3d, 0.25); gr.fillRoundedRect(100, -6, w, 12, 6); gr.fillStyle(0x17b890, 1); gr.fillRoundedRect(100, -6, w * v, 12, 6); knob.x = 100 + w * v; };
    set(RR.Save.data[key] == null ? 0.8 : RR.Save.data[key]);
    const hit = this.add.rectangle(100 + w / 2, 0, w + 30, 40, 0, 0).setInteractive();
    const move = p => { const lx = (p.x - this.pausePanel.x) / this.pausePanel.scale - (x + 100); set(lx / w); };
    hit.on('pointerdown', move); hit.on('pointermove', p => { if (p.isDown) move(p); });
    c.add([t, gr, knob, hit]);
    return c;
  }

  // ---------------- results ----------------
  showResult(r) { this.time.delayedCall(r.win ? 700 : 1100, () => this.buildResult(r)); }

  buildResult(r) {
    const g = this.g, lvl = g.level, W = this.scale.width, H = this.scale.height;
    [this.brakeBtn, this.gasBtn, this.honkBtn].forEach(b => b.setVisible(false));
    const c = this.add.container(W / 2, H / 2).setDepth(200);
    const shade = this.add.rectangle(0, 0, 4000, 4000, 0x1a1430, 0.5).setInteractive();
    c.add([shade, RR.panel(this, 560, 520, r.win ? 0xfff6e0 : 0xffe9ec)]);
    this.panel = c;
    if (r.win) {
      const perfect = r.stars === 3;
      c.add(RR.title(this, 0, -212, g.isDaily ? 'DAILY RIDE DONE!' : (perfect ? 'PERFECT RIDE!' : 'DROPPED OFF!'), 44, perfect ? '#ffd23f' : '#7CFC00'));
      for (let i = 0; i < 3; i++) {
        const s = this.add.image(-110 + i * 110, -118 - (i === 1 ? 14 : 0), i < r.stars ? 'star_on' : 'star_off').setScale(0);
        c.add(s);
        this.tweens.add({ targets: s, scale: (i === 1 ? 1.5 : 1.25) / RR.R, delay: 300 + i * 320, duration: 380, ease: 'Back.easeOut', onStart: () => { if (i < r.stars) { RR.Audio.star(i); this.cameras.main.shake(80, 0.004); } } });
      }
      const reasons = ['Finished', r.lost === 0 ? 'Nobody fell out' : (r.lost + ' passenger' + (r.lost > 1 ? 's' : '') + ' lost'), 'Under ' + r.target + 's'];
      reasons.forEach((t, i) => c.add(this.add.text(-110 + i * 110, -50, t, { fontFamily: RR.FONT2, fontSize: '14px', color: i < r.stars || (i === 1 && r.lost === 0) || (i === 2 && r.time <= r.target) ? '#2a1f3d' : '#9a8fb5', fontStyle: '600', align: 'center', wordWrap: { width: 100 } }).setOrigin(0.5, 0)));
      const tt = this.add.text(0, 22, '0.0s', { fontFamily: RR.FONT, fontSize: '54px', color: '#2a1f3d' }).setOrigin(0.5);
      c.add(tt);
      const counter = { v: 0 };
      this.tweens.add({ targets: counter, v: r.time, duration: 900, delay: 200, ease: 'Cubic.easeOut', onUpdate: () => { tt.setText(counter.v.toFixed(1) + 's'); if (Math.random() < 0.3) RR.Audio.tick(); } });
      if (r.isRecord && r.prevBest != null) {
        const rib = this.add.text(150, 6, 'NEW BEST!\n-' + (r.prevBest - r.time).toFixed(1) + 's', { fontFamily: RR.FONT, fontSize: '18px', color: '#ffffff', backgroundColor: '#ff5d9e', padding: { x: 10, y: 6 }, align: 'center' }).setOrigin(0.5).setRotation(0.15).setScale(0);
        c.add(rib); this.tweens.add({ targets: rib, scale: 1, delay: 1200, duration: 300, ease: 'Back.easeOut' });
      } else if (!r.isRecord && r.prevBest != null) c.add(this.add.text(0, 62, 'Best: ' + r.prevBest.toFixed(1) + 's', { fontFamily: RR.FONT2, fontSize: '16px', color: '#6a5f8a', fontStyle: '600' }).setOrigin(0.5));
      if (g.isDaily) {
        c.add(RR.button(this, 0, 118, 320, 58, 'SHARE MY TIME', 0x4e8cff, () => {
          const text = 'Rickshaw Rampage Daily ' + lvl.dateKey + ': ' + r.time + 's ' + '⭐'.repeat(r.stars) + ' (' + r.aboard + '/' + r.total + ' passengers home). Beat me: ' + location.origin + location.pathname.replace(/play\/?.*$/, '');
          if (navigator.share) navigator.share({ text }).catch(() => {}); else { try { navigator.clipboard.writeText(text); } catch (e) {} this.toast('Copied! Paste it to challenge friends.'); }
        }));
        c.add(RR.button(this, -130, 196, 220, 56, 'RETRY', 0xff9f1c, () => g.restart()));
        c.add(RR.button(this, 130, 196, 220, 56, 'MENU', 0x5a4e8c, () => g.goTo('Menu')));
      } else {
        const next = RR.getLevel(lvl.id + 1);
        c.add(RR.button(this, 0, 118, 320, 64, next ? 'NEXT RIDE  ▶' : 'ALL DONE!', 0x17b890, () => g.nextLevel(), { size: 28 }));
        c.add(RR.button(this, -130, 200, 220, 56, 'RETRY', 0xff9f1c, () => g.restart()));
        c.add(RR.button(this, 130, 200, 220, 56, 'LEVELS', 0x5a4e8c, () => g.goTo('LevelSelect', { world: lvl.world })));
      }
    } else {
      c.add(RR.title(this, 0, -205, ['OOPS!', 'WHOOPS!', 'AIYO!', 'NOOO!'][Math.floor(Math.random() * 4)], 52, '#ff5d7a'));
      c.add(this.add.text(0, -125, r.reason, { fontFamily: RR.FONT2, fontSize: '22px', color: '#2a1f3d', align: 'center', wordWrap: { width: 460 }, fontStyle: '600' }).setOrigin(0.5));
      // how far you got
      const bar = this.add.graphics(); bar.fillStyle(0x2a1f3d, 0.2); bar.fillRoundedRect(-200, -70, 400, 18, 9);
      c.add(bar);
      const fill = this.add.graphics(); c.add(fill);
      const prog = { v: 0 };
      this.tweens.add({ targets: prog, v: r.progress, duration: 700, ease: 'Cubic.easeOut', onUpdate: () => { fill.clear(); fill.fillStyle(0xff9f1c, 1); fill.fillRoundedRect(-200, -70, Math.max(18, 400 * prog.v), 18, 9); } });
      c.add(this.add.text(0, -40, Math.round(r.progress * 100) + '% of the way there', { fontFamily: RR.FONT2, fontSize: '16px', color: '#6a5f8a', fontStyle: '600' }).setOrigin(0.5));
      c.add(RR.button(this, 0, 40, 320, 70, 'TRY AGAIN', 0x17b890, () => g.restart(), { size: 30 }));
      c.add(this.add.text(0, 86, this.isTouch ? '' : 'or press R', { fontFamily: RR.FONT2, fontSize: '14px', color: '#6a5f8a' }).setOrigin(0.5));
      if (!g.isDaily) c.add(RR.button(this, 0, 136, 340, 54, '▶ SKIP LEVEL (AD)', 0x9b5de5, () => {
        RR.Ads.rewarded(ok => {
          if (!ok) { this.toast('No ad available right now.'); return; }
          RR.Save.skipLevel(lvl.id);
          const next = RR.getLevel(lvl.id + 1);
          if (next) { this.scene.stop(); g.scene.start('Game', { level: next }); } else g.goTo('LevelSelect', { world: lvl.world });
        });
      }, { size: 20 }));
      c.add(RR.button(this, 0, 204, 220, 52, g.isDaily ? 'MENU' : 'LEVELS', 0x5a4e8c, () => g.goTo(g.isDaily ? 'Menu' : 'LevelSelect', { world: lvl.world }), { size: 20 }));
      this.input.keyboard.once('keydown-R', () => g.restart());
    }
    const s = Math.min(1, (W - 16) / 560, (H - 16) / 540);
    c.setScale(s * 0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: s, alpha: 1, duration: 320, ease: 'Back.easeOut' });
  }

  toast(msg) {
    const t = this.add.text(this.scale.width / 2, this.scale.height - 40, msg, { fontFamily: RR.FONT2, fontSize: '18px', color: '#ffffff', backgroundColor: '#2a1f3dee', padding: { x: 14, y: 8 }, fontStyle: '600' }).setOrigin(0.5).setDepth(400);
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });
  }
};
