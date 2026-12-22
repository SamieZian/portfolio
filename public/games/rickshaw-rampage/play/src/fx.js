// Particle effects and comic pop-up text, shared by game scenes.
window.RR = window.RR || {};

RR.FX = class {
  constructor(scene) {
    this.scene = scene;
    const P = (key, cfg, depth) => { const e = scene.add.particles(0, 0, key, Object.assign({ emitting: false }, cfg)); e.setDepth(depth || 15); return e; };
    this.dustE = P('p_dust', { lifespan: { min: 400, max: 750 }, speed: { min: 20, max: 90 }, angle: { min: 190, max: 350 }, scale: { start: 0.9, end: 2.2 }, alpha: { start: 0.55, end: 0 }, tint: 0xe8d5b0, gravityY: -20 }, 13);
    this.puffE = P('p_puff', { lifespan: { min: 500, max: 800 }, speedX: { min: -40, max: -15 }, speedY: { min: -30, max: -10 }, scale: { start: 0.08, end: 0.32 }, alpha: { start: 0.6, end: 0 }, tint: 0xbfbfc8 }, 8.5);
    this.sparkE = P('p_spark', { lifespan: 300, speed: { min: 120, max: 260 }, angle: { min: 180, max: 340 }, scale: { start: 0.35, end: 0 }, tint: [0xffe066, 0xffb703, 0xffffff], rotate: { min: 0, max: 360 }, gravityY: 500, blendMode: 'ADD' }, 16);
    this.splashE = P('p_drop', { lifespan: 450, speed: { min: 60, max: 160 }, angle: { min: 200, max: 300 }, scale: { start: 0.35, end: 0.1 }, alpha: { start: 0.9, end: 0 }, gravityY: 600 }, 13);
    this.confE = P('p_confetti', { lifespan: 2200, speed: { min: 200, max: 520 }, angle: { min: 230, max: 310 }, scale: { start: 0.5, end: 0.35 }, rotate: { start: 0, end: 720 }, gravityY: 600, tint: [0xff5d9e, 0xffd23f, 0x4ecdc4, 0x9b5de5, 0xff9f1c, 0x17b890] }, 20);
    this.lineE = P('p_line', { lifespan: 260, speedX: { min: -900, max: -700 }, scale: { start: 0.45, end: 0.2 }, alpha: { start: 0.7, end: 0 } }, 18);
    this.starE = P('p_star', { lifespan: 700, speed: { min: 80, max: 200 }, scale: { start: 0.5, end: 0 }, tint: 0xffd23f, gravityY: 200 }, 19);
  }
  dust(x, y, n, s) { this.dustE.explode(Math.round(n || 6), x, y); }
  puff(x, y, hard) { this.puffE.explode(hard ? 2 : 1, x, y); }
  sparks(x, y, n) { this.sparkE.explode(n || 6, x, y); }
  splash(x, y) { this.splashE.explode(4, x, y); }
  confetti(x, y) { this.confE.explode(70, x - 100, y); this.confE.explode(70, x + 100, y); }
  speedLine(x, y) { this.lineE.explode(1, x, y); }
  stars(x, y) { this.starE.explode(12, x, y); }
  popText(x, y, msg, color, size, rot) {
    const s = this.scene;
    const t = s.add.text(x, y, msg, { fontFamily: RR.FONT, fontSize: (size || 26) + 'px', color: color || '#fff', stroke: '#2a1f3d', strokeThickness: 7 })
      .setOrigin(0.5).setDepth(45).setScale(0.2).setRotation(rot != null ? rot : (Math.random() - 0.5) * 0.25);
    s.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 650, duration: 600, ease: 'Sine.easeIn', onComplete: () => t.destroy() });
    return t;
  }
};

// Shared UI helpers: chunky buttons, titles, panels.
RR.title = function (scene, x, y, text, size, color) {
  return scene.add.text(x, y, text, { fontFamily: RR.FONT, fontSize: size + 'px', color: color || '#ffd23f', stroke: '#2a1f3d', strokeThickness: Math.max(6, size / 6), shadow: { offsetX: 0, offsetY: size / 12, color: '#2a1f3d', fill: true, stroke: true } }).setOrigin(0.5);
};

RR.button = function (scene, x, y, w, h, label, color, onClick, opts) {
  opts = opts || {};
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const col = Phaser.Display.Color.IntegerToColor(color);
  const dark = col.clone().darken(25).color, light = col.clone().lighten(18).color;
  const draw = (press) => {
    g.clear();
    const o = press ? 4 : 0;
    g.fillStyle(0x2a1f3d, 1); g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, Math.min(18, h / 2));
    g.fillStyle(dark, 1); g.fillRoundedRect(-w / 2, -h / 2 + o, w, h, Math.min(18, h / 2));
    g.fillStyle(color, 1); g.fillRoundedRect(-w / 2, -h / 2 + o, w, h - 6, Math.min(18, h / 2));
    g.fillStyle(light, 0.6); g.fillRoundedRect(-w / 2 + 8, -h / 2 + o + 5, w - 16, Math.max(4, h * 0.18), 6);
    g.lineStyle(4, 0x2a1f3d, 1); g.strokeRoundedRect(-w / 2, -h / 2 + o, w, h, Math.min(18, h / 2));
  };
  draw(false);
  const t = scene.add.text(0, -3, label, { fontFamily: RR.FONT, fontSize: (opts.size || 24) + 'px', color: '#ffffff', stroke: '#2a1f3d', strokeThickness: 5 }).setOrigin(0.5);
  c.add([g, t]); c.label = t; c.setSize(w, h + 6);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerover', () => { if (!opts.disabled) { scene.tweens.add({ targets: c, scale: 1.05, duration: 90 }); } });
  c.on('pointerout', () => { scene.tweens.add({ targets: c, scale: 1, duration: 90 }); draw(false); t.y = -3; });
  c.on('pointerdown', () => { draw(true); t.y = 1; });
  c.on('pointerup', () => { draw(false); t.y = -3; if (opts.disabled) return; RR.Audio.unlock(); RR.Audio.click(); onClick && onClick(); });
  c.redraw = (newColor) => { color = newColor; draw(false); };
  return c;
};

RR.panel = function (scene, w, h, color) {
  const g = scene.add.graphics();
  g.fillStyle(0x2a1f3d, 1); g.fillRoundedRect(-w / 2, -h / 2 + 10, w, h, 28);
  g.fillStyle(color || 0xfff6e0, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, 28);
  g.lineStyle(5, 0x2a1f3d, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 28);
  return g;
};

// Fade out, then start a scene.
RR.go = function (scene, key, data) {
  RR.Audio.whoosh();
  scene.cameras.main.fadeOut(200, 35, 27, 85);
  scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start(key, data));
};
