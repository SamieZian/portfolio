// Procedural art: every texture in the game is drawn here with Canvas2D at 3x resolution,
// then displayed at 1/3 scale so it stays crisp when the camera zooms.
window.RR = window.RR || {};

RR.R = 3;                       // texture resolution multiplier
RR.OUT = '#2a1f3d';             // outline colour used by everything
RR.FONT = '"Lilita One", "Arial Black", sans-serif';
RR.FONT2 = '"Fredoka", "Arial Rounded MT Bold", Arial, sans-serif';

RR.SKINS = [
  { id: 'classic', name: 'Classic Green', body: '#2fa84f', body2: '#1f7a39', roof: '#ffd23f', roof2: '#e8a900', need: 0 },
  { id: 'mumbai', name: 'Mumbai Black', body: '#2b2b33', body2: '#16161c', roof: '#ffd23f', roof2: '#e8a900', need: 15 },
  { id: 'tiffin', name: 'Tiffin Blue', body: '#2f7fe0', body2: '#1d5aa8', roof: '#f4f4f4', roof2: '#cfcfd8', need: 35 },
  { id: 'disco', name: 'Disco Auto', body: '#9b5de5', body2: '#6c3bb0', roof: '#ff5d9e', roof2: '#d23b78', need: 60 },
  { id: 'golden', name: 'Golden Raja', body: '#e0b43a', body2: '#a97f17', roof: '#fff1a8', roof2: '#e6cf6a', need: 80 }
];

// Passenger cast. Every character is built from the same parts with different colours and hair/hats.
RR.CAST = [
  { id: 'auntie', name: 'Auntie Pinky', skin: '#c98b5e', shirt: '#ff5d9e', shirt2: '#d63b7c', pants: '#ff5d9e', hair: 'bun', hairCol: '#2a1a14', extra: 'bindi' },
  { id: 'student', name: 'Ravi', skin: '#b97a50', shirt: '#2f7fe0', shirt2: '#1f5cb0', pants: '#3b3b55', hair: 'spiky', hairCol: '#1d1410', extra: 'headphones' },
  { id: 'grandpa', name: 'Dada', skin: '#d7a27a', shirt: '#f4f1e8', shirt2: '#cfc9b8', pants: '#8a7f6a', hair: 'bald', hairCol: '#eeeeee', extra: 'glasses' },
  { id: 'tourist', name: 'Steve', skin: '#f2b99a', shirt: '#ff6b3d', shirt2: '#d44a1f', pants: '#e8d6a8', hair: 'sunhat', hairCol: '#e9c46a', extra: 'camera' },
  { id: 'office', name: 'Mr. Mehta', skin: '#a8714b', shirt: '#59607a', shirt2: '#3f4459', pants: '#3f4459', hair: 'neat', hairCol: '#1a1410', extra: 'tie' },
  { id: 'uncle', name: 'Roof Uncle', skin: '#b77a52', shirt: '#ff9f1c', shirt2: '#d97d00', pants: '#f4f1e8', hair: 'cap', hairCol: '#3a2a20', extra: 'mustache' },
  { id: 'driver', name: 'Bablu', skin: '#a46c45', shirt: '#c9b27c', shirt2: '#9e8854', pants: '#6b5d3e', hair: 'cap2', hairCol: '#1d1410', extra: 'mustache' }
];

(function () {
  const R = RR.R, OUT = RR.OUT;

  function tex(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const t = scene.textures.createCanvas(key, Math.ceil(w * R), Math.ceil(h * R));
    const ctx = t.getContext();
    ctx.save(); ctx.scale(R, R);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    draw(ctx, w, h);
    ctx.restore();
    t.refresh();
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fillStroke(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw || 2; ctx.strokeStyle = OUT; ctx.stroke(); }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
  function shade(hex, amt) { // amt -1..1
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  RR.shade = shade;

  // ---------------- characters ----------------
  // Head without face (face parts are separate sprites so expressions can change). Head radius 11, centre (14,15).
  function drawHead(ctx, c, ox, oy) {
    const cx = ox + 14, cy = oy + 15;
    // hair behind
    if (c.hair === 'bun') { circle(ctx, cx - 9, cy - 8, 6); fillStroke(ctx, c.hairCol, 1.8); }
    // ears
    circle(ctx, cx - 10.5, cy + 1, 3); fillStroke(ctx, shade(c.skin, -0.08), 1.6);
    circle(ctx, cx + 10.5, cy + 1, 3); fillStroke(ctx, shade(c.skin, -0.08), 1.6);
    // head
    ctx.beginPath(); ctx.ellipse(cx, cy, 11, 11.5, 0, 0, Math.PI * 2); fillStroke(ctx, c.skin, 2);
    // cheek shade
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, 11, 11.5, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = shade(c.skin, -0.07); ctx.beginPath(); ctx.ellipse(cx + 9, cy + 7, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,120,0.35)'; circle(ctx, cx - 6, cy + 5, 2.6); ctx.fill(); circle(ctx, cx + 7, cy + 5, 2.6); ctx.fill();
    ctx.restore();
    // hair / hats
    ctx.lineWidth = 2; ctx.strokeStyle = OUT;
    if (c.hair === 'bun' || c.hair === 'neat') {
      ctx.beginPath(); ctx.moveTo(cx - 11, cy - 1); ctx.quadraticCurveTo(cx - 12, cy - 13, cx, cy - 12.5);
      ctx.quadraticCurveTo(cx + 12, cy - 13, cx + 11, cy - 1); ctx.quadraticCurveTo(cx + 4, cy - 8, cx - 3, cy - 6);
      ctx.quadraticCurveTo(cx - 8, cy - 4, cx - 11, cy - 1); fillStroke(ctx, c.hairCol, 2);
    } else if (c.hair === 'spiky') {
      ctx.beginPath(); ctx.moveTo(cx - 11, cy - 2);
      const pts = [[-12, -10], [-7, -9], [-6, -17], [-1, -11], [2, -18], [5, -11], [10, -15], [10, -8], [13, -6], [11, -1]];
      pts.forEach(p => ctx.lineTo(cx + p[0], cy + p[1]));
      ctx.quadraticCurveTo(cx, cy - 7, cx - 11, cy - 2); fillStroke(ctx, c.hairCol, 2);
    } else if (c.hair === 'bald') {
      ctx.beginPath(); ctx.moveTo(cx - 11.5, cy + 2); ctx.quadraticCurveTo(cx - 13, cy - 5, cx - 8, cy - 4); fillStroke(ctx, c.hairCol, 1.6);
      ctx.beginPath(); ctx.moveTo(cx + 11.5, cy + 2); ctx.quadraticCurveTo(cx + 13, cy - 5, cx + 8, cy - 4); fillStroke(ctx, c.hairCol, 1.6);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(cx - 3, cy - 8, 4, 2, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (c.hair === 'sunhat') {
      ctx.beginPath(); ctx.ellipse(cx, cy - 7, 18, 4.5, 0, 0, Math.PI * 2); fillStroke(ctx, c.hairCol, 2);
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 8); ctx.quadraticCurveTo(cx, cy - 22, cx + 9, cy - 8); ctx.closePath(); fillStroke(ctx, c.hairCol, 2);
      ctx.fillStyle = '#e76f51'; ctx.fillRect(cx - 9, cy - 11, 18, 3);
    } else if (c.hair === 'cap' || c.hair === 'cap2') {
      ctx.beginPath(); ctx.moveTo(cx - 11, cy - 3); ctx.quadraticCurveTo(cx - 10, cy - 15, cx + 1, cy - 14);
      ctx.quadraticCurveTo(cx + 11, cy - 13, cx + 11, cy - 4); ctx.closePath(); fillStroke(ctx, c.hair === 'cap' ? '#3a3a4a' : '#c9b27c', 2);
      ctx.beginPath(); rr(ctx, cx + 2, cy - 6, 15, 3.5, 1.7); fillStroke(ctx, c.hair === 'cap' ? '#2a2a36' : '#9e8854', 1.6);
    }
    // extras on head
    if (c.extra === 'bindi') { ctx.fillStyle = '#e63946'; circle(ctx, cx, cy - 5, 1.3); ctx.fill(); }
    if (c.extra === 'headphones') {
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#222'; ctx.beginPath(); ctx.arc(cx, cy - 1, 12.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      rr(ctx, cx - 14, cy - 2, 5, 8, 2); fillStroke(ctx, '#ff5d5d', 1.6); rr(ctx, cx + 9, cy - 2, 5, 8, 2); fillStroke(ctx, '#ff5d5d', 1.6);
    }
  }
  function drawTorso(ctx, c, ox, oy, w, h) {
    rr(ctx, ox, oy, w, h, 6); fillStroke(ctx, c.shirt, 2);
    ctx.save(); rr(ctx, ox, oy, w, h, 6); ctx.clip();
    ctx.fillStyle = c.shirt2; ctx.fillRect(ox + w * 0.62, oy, w, h);
    if (c.id === 'tourist') { ctx.fillStyle = '#ffd166'; for (let i = 0; i < 5; i++) { circle(ctx, ox + 3 + (i * 5) % w, oy + 4 + (i * 7) % h, 1.6); ctx.fill(); } }
    ctx.restore();
    if (c.extra === 'tie') { ctx.beginPath(); ctx.moveTo(ox + w / 2, oy + 1); ctx.lineTo(ox + w / 2 + 2.5, oy + 10); ctx.lineTo(ox + w / 2, oy + 13); ctx.lineTo(ox + w / 2 - 2.5, oy + 10); ctx.closePath(); fillStroke(ctx, '#e63946', 1.4); }
    if (c.id === 'auntie') { ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(ox + 2, oy + 2); ctx.lineTo(ox + w - 2, oy + h - 2); ctx.stroke(); }
    if (c.extra === 'camera') { rr(ctx, ox + 3, oy + 5, 9, 6, 1.5); fillStroke(ctx, '#333', 1.4); ctx.fillStyle = '#9ad'; circle(ctx, ox + 7.5, oy + 8, 1.6); ctx.fill(); }
  }

  RR.makeCharacterTextures = function (scene) {
    RR.CAST.forEach(c => {
      tex(scene, 'head_' + c.id, 32, 32, ctx => drawHead(ctx, c, 2, 2));
      tex(scene, 'torso_' + c.id, 22, 22, ctx => drawTorso(ctx, c, 2, 2, 18, 18));
      tex(scene, 'arm_' + c.id, 8, 16, ctx => {
        rr(ctx, 1.5, 1, 5, 11, 2.5); fillStroke(ctx, c.shirt, 1.6);
        circle(ctx, 4, 12.5, 2.6); fillStroke(ctx, c.skin, 1.5);
      });
      tex(scene, 'leg_' + c.id, 9, 18, ctx => {
        rr(ctx, 1.5, 1, 6, 13, 2.5); fillStroke(ctx, c.pants, 1.6);
        rr(ctx, 0.8, 12.5, 8, 4.2, 2); fillStroke(ctx, '#3a2a20', 1.5);
      });
    });
    // ---- face parts (shared) ----
    tex(scene, 'eyes_open', 20, 10, ctx => {
      [5, 15].forEach(x => { ctx.beginPath(); ctx.ellipse(x, 5, 3.4, 3.9, 0, 0, Math.PI * 2); fillStroke(ctx, '#fff', 1.4); ctx.fillStyle = OUT; circle(ctx, x + 0.6, 5.4, 1.8); ctx.fill(); ctx.fillStyle = '#fff'; circle(ctx, x + 1.2, 4.6, 0.6); ctx.fill(); });
    });
    tex(scene, 'eyes_wide', 22, 12, ctx => {
      [5.5, 16.5].forEach(x => { ctx.beginPath(); ctx.ellipse(x, 6, 4.6, 5.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#fff', 1.4); ctx.fillStyle = OUT; circle(ctx, x, 6, 1.1); ctx.fill(); });
    });
    tex(scene, 'eyes_closed', 20, 10, ctx => {
      ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
      [5, 15].forEach(x => { ctx.beginPath(); ctx.arc(x, 4, 3, 0.2, Math.PI - 0.2); ctx.stroke(); });
    });
    tex(scene, 'eyes_happy', 20, 10, ctx => {
      ctx.lineWidth = 1.8; ctx.strokeStyle = OUT;
      [5, 15].forEach(x => { ctx.beginPath(); ctx.arc(x, 7, 3, Math.PI + 0.3, -0.3); ctx.stroke(); });
    });
    tex(scene, 'eyes_dizzy', 20, 10, ctx => {
      ctx.lineWidth = 1.7; ctx.strokeStyle = OUT;
      [5, 15].forEach(x => { ctx.beginPath(); ctx.moveTo(x - 2.5, 2.5); ctx.lineTo(x + 2.5, 7.5); ctx.moveTo(x + 2.5, 2.5); ctx.lineTo(x - 2.5, 7.5); ctx.stroke(); });
    });
    tex(scene, 'glasses', 22, 9, ctx => {
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#333'; ctx.fillStyle = 'rgba(180,220,255,0.25)';
      [5.5, 16.5].forEach(x => { circle(ctx, x, 4.5, 4); ctx.fill(); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(9.5, 4); ctx.lineTo(12.5, 4); ctx.stroke();
    });
    tex(scene, 'brows_calm', 20, 5, ctx => { ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(2, 3); ctx.quadraticCurveTo(5, 1, 8, 3); ctx.moveTo(12, 3); ctx.quadraticCurveTo(15, 1, 18, 3); ctx.stroke(); });
    tex(scene, 'brows_worried', 20, 6, ctx => { ctx.lineWidth = 1.7; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(8, 1); ctx.moveTo(12, 1); ctx.lineTo(18, 3); ctx.stroke(); });
    tex(scene, 'brows_scared', 20, 6, ctx => { ctx.lineWidth = 1.8; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(8, 1); ctx.moveTo(12, 1); ctx.lineTo(18, 5); ctx.stroke(); });
    tex(scene, 'brows_angry', 20, 6, ctx => { ctx.lineWidth = 1.8; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(2, 1); ctx.lineTo(8, 4); ctx.moveTo(12, 4); ctx.lineTo(18, 1); ctx.stroke(); });
    tex(scene, 'mouth_smile', 12, 7, ctx => { ctx.beginPath(); ctx.moveTo(1.5, 1.5); ctx.quadraticCurveTo(6, 8, 10.5, 1.5); ctx.closePath(); fillStroke(ctx, '#7a2230', 1.4); });
    tex(scene, 'mouth_grin', 14, 8, ctx => { ctx.beginPath(); ctx.moveTo(1.5, 1.5); ctx.quadraticCurveTo(7, 9, 12.5, 1.5); ctx.closePath(); fillStroke(ctx, '#fff', 1.4); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(12, 3); ctx.stroke(); });
    tex(scene, 'mouth_flat', 10, 4, ctx => { ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(8, 2.4); ctx.stroke(); });
    tex(scene, 'mouth_wobbly', 12, 5, ctx => { ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(1, 3); ctx.quadraticCurveTo(3, 1, 5, 3); ctx.quadraticCurveTo(7, 5, 9, 3); ctx.quadraticCurveTo(10, 2, 11, 3); ctx.stroke(); });
    tex(scene, 'mouth_o', 8, 9, ctx => { ctx.beginPath(); ctx.ellipse(4, 4.5, 2.6, 3.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#7a2230', 1.4); });
    tex(scene, 'mouth_scream', 12, 13, ctx => {
      ctx.beginPath(); ctx.ellipse(6, 6.5, 4.6, 5.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#5a1020', 1.5);
      ctx.fillStyle = '#ff7b8a'; ctx.beginPath(); ctx.ellipse(6, 9.5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(3.2, 1.6, 5.6, 1.6);
    });
    tex(scene, 'mustache', 14, 5, ctx => { ctx.beginPath(); ctx.moveTo(7, 1.5); ctx.quadraticCurveTo(12, 0, 13, 4); ctx.quadraticCurveTo(9, 3, 7, 3.5); ctx.quadraticCurveTo(5, 3, 1, 4); ctx.quadraticCurveTo(2, 0, 7, 1.5); fillStroke(ctx, '#1d1410', 1); });
    tex(scene, 'mustache_white', 14, 5, ctx => { ctx.beginPath(); ctx.moveTo(7, 1.5); ctx.quadraticCurveTo(12, 0, 13, 4); ctx.quadraticCurveTo(9, 3, 7, 3.5); ctx.quadraticCurveTo(5, 3, 1, 4); ctx.quadraticCurveTo(2, 0, 7, 1.5); fillStroke(ctx, '#f2f2f2', 1); });
    tex(scene, 'sweat', 5, 7, ctx => { ctx.beginPath(); ctx.moveTo(2.5, 0.5); ctx.quadraticCurveTo(5, 4, 4, 5.5); ctx.quadraticCurveTo(2.5, 7, 1, 5.5); ctx.quadraticCurveTo(0, 4, 2.5, 0.5); ctx.fillStyle = '#7fd3ff'; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = '#2b7bb9'; ctx.stroke(); });
  };

  // ---------------- rickshaw ----------------
  // Sprite space: 124 x 100, origin at centre (62,50). Physics: base (-2,17) 108x22, canopy (-10,-16) 80x40, wheels (-34,28) and (40,28) r17.
  RR.makeRickshawTextures = function (scene) {
    RR.SKINS.forEach(s => {
      // BACK layer: cabin interior + bench seat (drawn behind passengers)
      tex(scene, 'rk_back_' + s.id, 124, 100, ctx => {
        ctx.translate(62, 50);
        ctx.fillStyle = '#2a1f3d'; rr(ctx, -55, -38, 101, 46, 6); ctx.fill();
        ctx.fillStyle = '#3b2f55'; rr(ctx, -52, -34, 70, 30, 5); ctx.fill();
        rr(ctx, -54, -14, 72, 18, 5); fillStroke(ctx, '#b23a48', 1.6);
        ctx.fillStyle = '#d65a68'; ctx.fillRect(-52, -12, 68, 3);
        rr(ctx, -50, -32, 16, 12, 3); ctx.fillStyle = '#5a6a9a'; ctx.fill();
        ctx.fillStyle = '#3b2f55'; rr(ctx, 26, -34, 16, 34, 4); ctx.fill();
      });
      // FRONT layer: hull, canopy, pillars, windshield, lights (cabin opening left transparent)
      tex(scene, 'rk_front_' + s.id, 124, 100, ctx => {
        ctx.translate(62, 50);
        ctx.beginPath();
        ctx.moveTo(-59, -38); ctx.quadraticCurveTo(-59, -50, -46, -50); ctx.lineTo(38, -50);
        ctx.quadraticCurveTo(52, -50, 55, -38); ctx.lineTo(55, -34); ctx.lineTo(-59, -34); ctx.closePath();
        fillStroke(ctx, s.roof, 2.2);
        ctx.save(); ctx.clip(); ctx.fillStyle = s.roof2; ctx.fillRect(-60, -39, 120, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-50, -48, 82, 3); ctx.restore();
        ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-40, -50); ctx.lineTo(-40, -55); ctx.lineTo(20, -55); ctx.lineTo(20, -50); ctx.stroke();
        rr(ctx, -60, -36, 7, 46, 3); fillStroke(ctx, s.roof2, 1.8);
        rr(ctx, 19, -36, 5, 42, 2); fillStroke(ctx, '#3a3a4a', 1.6);
        ctx.beginPath(); ctx.moveTo(43, -34); ctx.lineTo(54, -34); ctx.lineTo(58, 0); ctx.lineTo(47, 0); ctx.closePath();
        ctx.fillStyle = 'rgba(170,220,255,0.55)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(48, -30); ctx.lineTo(51, -6); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-61, 2); ctx.quadraticCurveTo(-62, 24, -53, 26);
        ctx.arc(-34, 28, 20, Math.PI * 1.05, Math.PI * 1.95, false);
        ctx.lineTo(18, 26); ctx.arc(40, 28, 20, Math.PI * 1.05, Math.PI * 1.95, false);
        ctx.lineTo(60, 24); ctx.quadraticCurveTo(64, 10, 58, 0); ctx.lineTo(46, 0); ctx.lineTo(42, 4); ctx.lineTo(-61, 4); ctx.closePath();
        fillStroke(ctx, s.body, 2.2);
        ctx.save(); ctx.clip();
        ctx.fillStyle = s.body2; ctx.fillRect(-62, 16, 130, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-58, 6, 110, 3);
        ctx.fillStyle = s.roof; ctx.fillRect(-58, 11, 76, 3);
        ctx.restore();
        rr(ctx, -47, 14, 16, 7, 1.5); fillStroke(ctx, '#ffe169', 1.2);
        ctx.fillStyle = OUT; ctx.font = 'bold 5px Arial'; ctx.fillText('HA 01', -45.5, 19.6);
        circle(ctx, 59, 7, 4.2); fillStroke(ctx, '#fff6c2', 1.8);
        ctx.fillStyle = '#fff'; circle(ctx, 58, 6, 1.4); ctx.fill();
        rr(ctx, -64, 6, 4, 6, 1.5); fillStroke(ctx, '#ff3b3b', 1.4);
        rr(ctx, -67, 18, 8, 3, 1.5); fillStroke(ctx, '#666', 1.2);
      });
    });
    // wheel
    tex(scene, 'wheel', 38, 38, ctx => {
      ctx.translate(19, 19);
      circle(ctx, 0, 0, 17); fillStroke(ctx, '#2b2b33', 2.2);
      ctx.strokeStyle = '#444452'; ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 16.5, Math.sin(a) * 16.5); ctx.stroke(); }
      circle(ctx, 0, 0, 9.5); fillStroke(ctx, '#c9ccd6', 1.6);
      ctx.strokeStyle = '#7d8191'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5); ctx.stroke(); }
      circle(ctx, 0, 0, 3); fillStroke(ctx, '#ffd23f', 1.4);
    });
    tex(scene, 'exhaust', 10, 6, ctx => { rr(ctx, 1, 1, 8, 4, 2); fillStroke(ctx, '#777', 1.2); });
  };

  // ---------------- props, obstacles ----------------
  RR.makePropTextures = function (scene) {
    // Cow with a face
    tex(scene, 'cow', 86, 56, ctx => {
      ctx.translate(2, 2);
      [[14, 34], [22, 36], [52, 36], [60, 34]].forEach(l => { rr(ctx, l[0], l[1], 7, 16, 3); fillStroke(ctx, '#f4f1e8', 1.8); rr(ctx, l[0], l[1] + 12, 7, 5, 2); fillStroke(ctx, '#3a2a20', 1.5); });
      ctx.beginPath(); ctx.moveTo(6, 22); ctx.quadraticCurveTo(-2, 30, 2, 40); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
      rr(ctx, 6, 10, 62, 32, 15); fillStroke(ctx, '#f8f6ef', 2.2);
      ctx.fillStyle = '#3a2a20'; ctx.beginPath(); ctx.ellipse(24, 20, 8, 6, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(48, 30, 7, 5, -0.2, 0, Math.PI * 2); ctx.fill();
      // hump
      ctx.beginPath(); ctx.ellipse(54, 10, 8, 6, 0, Math.PI, 0); fillStroke(ctx, '#f8f6ef', 2);
      // head
      rr(ctx, 62, 2, 20, 24, 9); fillStroke(ctx, '#f8f6ef', 2.2);
      rr(ctx, 66, 16, 16, 11, 5); fillStroke(ctx, '#ffb3c1', 1.8);
      ctx.fillStyle = OUT; circle(ctx, 71, 21, 1.2); ctx.fill(); circle(ctx, 77, 21, 1.2); ctx.fill();
      ctx.fillStyle = '#fff'; circle(ctx, 72, 10, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = OUT; circle(ctx, 73, 10.5, 1.4); ctx.fill();
      // horns + ear
      ctx.beginPath(); ctx.moveTo(64, 4); ctx.quadraticCurveTo(58, -2, 60, -4); ctx.lineWidth = 3; ctx.strokeStyle = '#e9d8a6'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(78, 4); ctx.quadraticCurveTo(84, -2, 82, -4); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(62, 9, 5, 2.5, 0.6, 0, Math.PI * 2); fillStroke(ctx, '#f0d0c0', 1.5);
      // bell
      circle(ctx, 66, 32, 3); fillStroke(ctx, '#ffd23f', 1.4);
    });
    tex(scene, 'crate', 30, 30, ctx => {
      rr(ctx, 1, 1, 28, 28, 3); fillStroke(ctx, '#d9a066', 2);
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(26, 26); ctx.moveTo(26, 4); ctx.lineTo(4, 26); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.strokeRect(4, 4, 22, 22);
      ctx.fillStyle = '#ff5d5d'; ctx.font = 'bold 6px Arial'; ctx.fillText('MANGO', 5.5, 17);
    });
    tex(scene, 'plank', 40, 12, ctx => { rr(ctx, 1, 1, 38, 10, 2); fillStroke(ctx, '#b07a4a', 1.8); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(4, 5, 30, 1.2); ctx.fillStyle = OUT; circle(ctx, 4, 6, 1); ctx.fill(); circle(ctx, 36, 6, 1); ctx.fill(); });
    tex(scene, 'crumble', 40, 22, ctx => {
      rr(ctx, 1, 1, 38, 20, 2); fillStroke(ctx, '#7d6a58', 1.8);
      ctx.fillStyle = '#4a4a52'; ctx.fillRect(2, 2, 36, 6);
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(12, 10); ctx.lineTo(9, 18); ctx.moveTo(28, 2); ctx.lineTo(25, 9); ctx.lineTo(30, 16); ctx.stroke();
    });
    tex(scene, 'boulder', 44, 44, ctx => {
      ctx.translate(22, 22); ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = 19 + (i % 3) * 1.5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); fillStroke(ctx, '#8d8a85', 2.2);
      ctx.fillStyle = '#6f6c68'; circle(ctx, 6, 6, 6); ctx.fill(); ctx.fillStyle = '#a9a6a0'; circle(ctx, -7, -6, 4); ctx.fill();
      // angry face
      ctx.lineWidth = 1.8; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-3, -1); ctx.moveTo(9, -4); ctx.lineTo(3, -1); ctx.stroke();
      ctx.fillStyle = OUT; circle(ctx, -5, 2, 1.6); ctx.fill(); circle(ctx, 5, 2, 1.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5, 10); ctx.quadraticCurveTo(0, 6, 5, 10); ctx.stroke();
    });
    tex(scene, 'coconut', 18, 18, ctx => { circle(ctx, 9, 9, 7.5); fillStroke(ctx, '#7a4a25', 2); ctx.fillStyle = '#5a3418'; circle(ctx, 7, 7, 1.2); ctx.fill(); circle(ctx, 11, 7, 1.2); ctx.fill(); circle(ctx, 9, 11, 1.2); ctx.fill(); });
    tex(scene, 'palm', 90, 170, ctx => {
      ctx.lineWidth = 2; ctx.strokeStyle = OUT;
      ctx.beginPath(); ctx.moveTo(40, 170); ctx.quadraticCurveTo(36, 90, 46, 34); ctx.lineTo(54, 34); ctx.quadraticCurveTo(46, 90, 52, 170); ctx.closePath(); fillStroke(ctx, '#a0703f', 2);
      ctx.strokeStyle = '#7a5030'; ctx.lineWidth = 1.2; for (let y = 50; y < 165; y += 10) { ctx.beginPath(); ctx.moveTo(41, y); ctx.lineTo(51, y - 2); ctx.stroke(); }
      const leaf = (a, l) => { ctx.save(); ctx.translate(50, 34); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.5, -14, l, 6); ctx.quadraticCurveTo(l * 0.5, -4, 0, 4); ctx.closePath(); fillStroke(ctx, '#2fa84f', 2); ctx.restore(); };
      leaf(-2.6, 42); leaf(-2.0, 40); leaf(-0.4, 42); leaf(0.3, 38); leaf(-1.2, 34); leaf(3.4, 34);
      ctx.fillStyle = '#7a4a25'; [[44, 38], [52, 40], [48, 44]].forEach(p => { circle(ctx, p[0], p[1], 4.5); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUT; ctx.stroke(); });
    });
    tex(scene, 'tree', 100, 140, ctx => {
      ctx.beginPath(); ctx.moveTo(44, 140); ctx.lineTo(46, 80); ctx.lineTo(54, 80); ctx.lineTo(56, 140); ctx.closePath(); fillStroke(ctx, '#8a5a35', 2);
      const blob = (x, y, r, c) => { circle(ctx, x, y, r); fillStroke(ctx, c, 2); };
      blob(30, 70, 24, '#3fae5a'); blob(70, 66, 26, '#3fae5a'); blob(50, 40, 30, '#4cc06a'); blob(50, 78, 20, '#35994e');
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; circle(ctx, 42, 30, 10); ctx.fill();
    });
    tex(scene, 'lamp', 40, 150, ctx => {
      rr(ctx, 16, 20, 6, 130, 2); fillStroke(ctx, '#4a4a5a', 1.8);
      ctx.beginPath(); ctx.moveTo(19, 22); ctx.quadraticCurveTo(22, 8, 34, 10); ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#4a4a5a'; ctx.stroke();
      rr(ctx, 28, 9, 12, 6, 2); fillStroke(ctx, '#ffe9a6', 1.6);
      rr(ctx, 12, 140, 14, 10, 2); fillStroke(ctx, '#4a4a5a', 1.8);
    });
    ['#ff6b6b', '#4ecdc4', '#ffd23f', '#9b5de5', '#ff9f1c'].forEach((col, i) => {
      tex(scene, 'shop' + i, 120, 110, ctx => {
        rr(ctx, 6, 20, 108, 90, 3); fillStroke(ctx, shade(col, 0.55), 2);
        // awning
        ctx.beginPath(); ctx.moveTo(2, 34); ctx.lineTo(10, 16); ctx.lineTo(110, 16); ctx.lineTo(118, 34); ctx.closePath(); fillStroke(ctx, col, 2);
        ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; for (let x = 0; x < 120; x += 16) { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x + 8, 10); ctx.lineTo(x + 16, 10); ctx.lineTo(x + 8, 40); ctx.closePath(); ctx.fill(); } ctx.restore();
        ctx.beginPath(); ctx.moveTo(2, 34); ctx.lineTo(10, 16); ctx.lineTo(110, 16); ctx.lineTo(118, 34); ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
        // sign
        rr(ctx, 20, 2, 80, 14, 3); fillStroke(ctx, '#fff', 1.8);
        ctx.fillStyle = OUT; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center';
        ctx.fillText(['CHAI', 'SAMOSA', 'PHONE FIX', 'SWEETS', 'TAILOR'][i], 60, 12.5);
        // window + door
        rr(ctx, 14, 46, 50, 36, 3); fillStroke(ctx, '#bfe3ff', 1.8);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(18, 50, 8, 28);
        rr(ctx, 74, 46, 32, 64, 3); fillStroke(ctx, shade(col, -0.35), 1.8);
        ctx.fillStyle = '#ffd23f'; circle(ctx, 100, 80, 2); ctx.fill();
        // goods on the counter
        for (let k = 0; k < 4; k++) { circle(ctx, 22 + k * 11, 78, 4); fillStroke(ctx, ['#ff6b6b', '#ffd23f', '#4ecdc4', '#ff9f1c'][k], 1.2); }
      });
    });
    tex(scene, 'sign_honk', 60, 70, ctx => {
      rr(ctx, 27, 26, 6, 44, 2); fillStroke(ctx, '#777', 1.6);
      rr(ctx, 2, 2, 56, 28, 4); fillStroke(ctx, '#ffd23f', 2);
      ctx.fillStyle = OUT; ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.fillText('HONK', 30, 14); ctx.font = 'bold 7px Arial'; ctx.fillText('OK PLEASE', 30, 24);
    });
    tex(scene, 'sign_slow', 50, 70, ctx => {
      rr(ctx, 22, 26, 6, 44, 2); fillStroke(ctx, '#777', 1.6);
      ctx.beginPath(); ctx.moveTo(25, 2); ctx.lineTo(48, 40); ctx.lineTo(2, 40); ctx.closePath(); fillStroke(ctx, '#fff', 2.2);
      ctx.beginPath(); ctx.moveTo(25, 8); ctx.lineTo(43, 37); ctx.lineTo(7, 37); ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = '#e63946'; ctx.stroke();
      ctx.fillStyle = OUT; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center'; ctx.fillText('!', 25, 33);
    });
    tex(scene, 'bush', 60, 34, ctx => { [[14, 22, 13], [30, 16, 16], [46, 22, 13]].forEach(b => { circle(ctx, b[0], b[1], b[2]); fillStroke(ctx, '#3fae5a', 2); }); ctx.fillStyle = '#ff5d9e'; [[22, 14], [38, 12], [46, 20]].forEach(p => { circle(ctx, p[0], p[1], 2); ctx.fill(); }); });
    tex(scene, 'rock', 50, 30, ctx => { ctx.beginPath(); ctx.moveTo(2, 30); ctx.lineTo(8, 10); ctx.lineTo(22, 2); ctx.lineTo(38, 6); ctx.lineTo(48, 30); ctx.closePath(); fillStroke(ctx, '#9a9590', 2); ctx.fillStyle = '#b8b3ad'; ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(22, 6); ctx.lineTo(26, 14); ctx.closePath(); ctx.fill(); });
    tex(scene, 'flag', 70, 150, ctx => {
      rr(ctx, 6, 10, 6, 140, 2); fillStroke(ctx, '#eeeeee', 1.8);
      circle(ctx, 9, 8, 5); fillStroke(ctx, '#ffd23f', 1.8);
      ctx.beginPath(); ctx.moveTo(12, 14); ctx.quadraticCurveTo(40, 6, 66, 18); ctx.lineTo(66, 52); ctx.quadraticCurveTo(40, 40, 12, 48); ctx.closePath(); fillStroke(ctx, '#fff', 2);
      ctx.save(); ctx.clip(); ctx.fillStyle = OUT; for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) if ((r + c) % 2 === 0) ctx.fillRect(12 + c * 8, 10 + r * 10 + c * 0.6, 8, 10); ctx.restore();
    });
    tex(scene, 'banner_home', 200, 60, ctx => {
      rr(ctx, 6, 4, 188, 40, 8); fillStroke(ctx, '#17b890', 2.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.fillText('DROP POINT', 100, 32);
      rr(ctx, 16, 44, 6, 16, 2); fillStroke(ctx, '#777', 1.4); rr(ctx, 178, 44, 6, 16, 2); fillStroke(ctx, '#777', 1.4);
    });
    tex(scene, 'banner_fake', 200, 60, ctx => {
      rr(ctx, 6, 4, 188, 40, 8); fillStroke(ctx, '#17b890', 2.4);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.fillText('DR0P P0INT', 100, 32);
      rr(ctx, 16, 44, 6, 16, 2); fillStroke(ctx, '#777', 1.4); rr(ctx, 178, 44, 6, 16, 2); fillStroke(ctx, '#777', 1.4);
    });
    tex(scene, 'bird', 20, 10, ctx => { ctx.lineWidth = 2; ctx.strokeStyle = '#2a1f3d'; ctx.beginPath(); ctx.moveTo(1, 3); ctx.quadraticCurveTo(5, 0, 10, 6); ctx.quadraticCurveTo(15, 0, 19, 3); ctx.stroke(); });
    tex(scene, 'car_bg0', 60, 26, ctx => { rr(ctx, 2, 8, 56, 12, 5); fillStroke(ctx, '#ff6b6b', 1.6); rr(ctx, 14, 1, 28, 10, 4); fillStroke(ctx, '#ff6b6b', 1.6); ctx.fillStyle = '#bfe3ff'; ctx.fillRect(17, 3, 10, 6); ctx.fillRect(29, 3, 10, 6); circle(ctx, 14, 21, 4.5); fillStroke(ctx, '#333', 1.4); circle(ctx, 46, 21, 4.5); fillStroke(ctx, '#333', 1.4); });
    tex(scene, 'bus_bg', 110, 40, ctx => { rr(ctx, 2, 2, 106, 30, 6); fillStroke(ctx, '#ff9f1c', 1.8); ctx.fillStyle = '#bfe3ff'; for (let i = 0; i < 6; i++) ctx.fillRect(8 + i * 16, 7, 12, 10); ctx.fillStyle = '#fff'; ctx.fillRect(4, 21, 102, 3); circle(ctx, 22, 33, 6); fillStroke(ctx, '#333', 1.4); circle(ctx, 88, 33, 6); fillStroke(ctx, '#333', 1.4); });
    tex(scene, 'cloud', 140, 64, ctx => {
      ctx.fillStyle = '#ffffff';
      [[30, 40, 22], [60, 28, 28], [95, 36, 24], [118, 44, 16], [70, 46, 22]].forEach(c => { circle(ctx, c[0], c[1], c[2]); ctx.fill(); });
      ctx.fillStyle = 'rgba(150,170,210,0.25)'; ctx.fillRect(10, 50, 120, 12);
    });
  };

  // ---------------- particles & ui ----------------
  RR.makeFxTextures = function (scene) {
    tex(scene, 'p_dust', 24, 24, ctx => { const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 12); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 24, 24); });
    tex(scene, 'p_puff', 20, 20, ctx => { circle(ctx, 10, 10, 8); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(42,31,61,0.5)'; ctx.stroke(); });
    tex(scene, 'p_spark', 10, 3, ctx => { ctx.fillStyle = '#fff'; rr(ctx, 0, 0, 10, 3, 1.5); ctx.fill(); });
    tex(scene, 'p_confetti', 6, 10, ctx => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 6, 10); });
    tex(scene, 'p_drop', 3, 14, ctx => { ctx.fillStyle = 'rgba(200,225,255,0.9)'; rr(ctx, 0, 0, 3, 14, 1.5); ctx.fill(); });
    tex(scene, 'p_line', 60, 3, ctx => { const g = ctx.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.9)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 60, 3); });
    const star = (ctx, cx, cy, r1, r2) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); };
    tex(scene, 'p_star', 14, 14, ctx => { star(ctx, 7, 7.5, 6.5, 3); ctx.fillStyle = '#fff'; ctx.fill(); });
    tex(scene, 'star_on', 64, 64, ctx => {
      star(ctx, 32, 34, 29, 13); ctx.fillStyle = '#ffb703'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke();
      star(ctx, 32, 31, 22, 10); ctx.fillStyle = '#ffd23f'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(24, 22, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    });
    tex(scene, 'star_off', 64, 64, ctx => { star(ctx, 32, 34, 29, 13); ctx.fillStyle = 'rgba(42,31,61,0.35)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(42,31,61,0.6)'; ctx.stroke(); });
    tex(scene, 'lock', 40, 48, ctx => {
      ctx.lineWidth = 6; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.arc(20, 20, 11, Math.PI, 0); ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#c9ccd6'; ctx.stroke();
      rr(ctx, 4, 20, 32, 26, 6); fillStroke(ctx, '#ffd23f', 3); ctx.fillStyle = OUT; circle(ctx, 20, 31, 3.5); ctx.fill(); ctx.fillRect(18.5, 31, 3, 8);
    });
    tex(scene, 'ghost_rk', 124, 100, ctx => {
      ctx.translate(62, 50); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(-58, -38); ctx.quadraticCurveTo(-58, -50, -44, -50); ctx.lineTo(36, -50); ctx.quadraticCurveTo(50, -50, 54, -36); ctx.lineTo(58, 0); ctx.quadraticCurveTo(64, 10, 60, 24); ctx.lineTo(-52, 26); ctx.quadraticCurveTo(-61, 24, -60, 2); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      circle(ctx, -34, 28, 16); ctx.stroke(); circle(ctx, 40, 28, 16); ctx.stroke();
    });
  };

  // ---------------- backgrounds ----------------
  RR.makeBackgroundTextures = function (scene) {
    const W = 1024, H = 360;
    // clear the top and bottom rows so the repeating tile sprites do not bleed a line across the sky
    const plain = (key, w, h, draw) => { if (scene.textures.exists(key)) scene.textures.remove(key); const t = scene.textures.createCanvas(key, w, h); const ctx = t.getContext(); ctx.lineJoin = 'round'; draw(ctx); ctx.clearRect(0, 0, w, 3); ctx.clearRect(0, h - 3, w, 3); t.refresh(); };
    const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
    // City far: soft skyline
    plain('bg_city_far', W, H, ctx => {
      let x = 0; while (x < W) { const w = 40 + rand() * 70, h = 90 + rand() * 170; ctx.fillStyle = '#5a2f8f'; ctx.fillRect(x, H - h, w, h); ctx.fillStyle = 'rgba(255,214,120,0.6)'; for (let wy = H - h + 10; wy < H - 10; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rand() > 0.4) ctx.fillRect(wx, wy, 5, 7); if (rand() > 0.6) { ctx.fillStyle = '#4a2478'; ctx.fillRect(x + w * 0.3, H - h - 14, 14, 14); } x += w + 2; }
    });
    plain('bg_city_near', W, H, ctx => {
      let x = 0; const cols = ['#ff4d8d', '#9b5cff', '#2bb8d6', '#ffb31a', '#ff7a3d', '#17b07c'];
      while (x < W) {
        const w = 70 + rand() * 80, h = 110 + rand() * 140, col = cols[Math.floor(rand() * cols.length)];
        ctx.fillStyle = col; ctx.strokeStyle = 'rgba(42,31,61,0.7)'; ctx.lineWidth = 3;
        ctx.fillRect(x, H - h, w, h); ctx.strokeRect(x, H - h, w, h);
        // glossy shading + glowing windows
        const gg = ctx.createLinearGradient(x, 0, x + w, 0); gg.addColorStop(0, 'rgba(255,255,255,0.18)'); gg.addColorStop(0.5, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(0,0,0,0.25)'); ctx.fillStyle = gg; ctx.fillRect(x, H - h, w, h);
        for (let wy = H - h + 14; wy < H - 30; wy += 26) for (let wx = x + 10; wx < x + w - 16; wx += 22) { const lit = rand() > 0.35; ctx.fillStyle = lit ? '#fff3b0' : 'rgba(30,15,60,0.55)'; if (lit) { ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 8; } ctx.fillRect(wx, wy, 12, 14); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(42,31,61,0.5)'; ctx.fillRect(wx, wy + 14, 12, 3); }
        if (rand() > 0.6) { const nc = ['#3df5ff', '#ff4dd8', '#7cff6b'][Math.floor(rand() * 3)]; ctx.fillStyle = nc; ctx.shadowColor = nc; ctx.shadowBlur = 16; ctx.fillRect(x + 8, H - h + 6, w - 16, 6); ctx.shadowBlur = 0; }
        // balcony laundry line
        if (rand() > 0.5) { ctx.strokeStyle = 'rgba(42,31,61,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 6, H - h + 40); ctx.quadraticCurveTo(x + w / 2, H - h + 50, x + w - 6, H - h + 40); ctx.stroke(); ['#ff5d9e', '#ffd23f', '#4ecdc4'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 14 + i * 16, H - h + 44, 9, 12); }); }
        // water tank
        if (rand() > 0.55) { ctx.fillStyle = '#2a2a36'; ctx.fillRect(x + w - 28, H - h - 18, 18, 18); }
        x += w + 4;
      }
    });
    plain('bg_hills_far', W, H, ctx => {
      ctx.fillStyle = '#8a3a9f'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H - 170 - Math.sin(x * Math.PI * 2 / W * 4) * 50 - Math.sin(x * Math.PI * 2 / W * 11) * 12); ctx.lineTo(W, H); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,220,0.35)'; ctx.beginPath(); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H - 170 - Math.sin(x * Math.PI * 2 / W * 4) * 50 - Math.sin(x * Math.PI * 2 / W * 11) * 12 + 6); ctx.lineTo(W, H - 120); ctx.lineTo(0, H - 120); ctx.fill();
    });
    plain('bg_hills_near', W, H, ctx => {
      ctx.fillStyle = '#2f9e6a'; ctx.strokeStyle = 'rgba(22,13,46,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, H - 110 - Math.sin(x * Math.PI * 2 / W * 6 + 1) * 40 - Math.sin(x * Math.PI * 2 / W * 17) * 7); ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 24; i++) { const x = rand() * W, y = H - 90 - rand() * 50; ctx.fillStyle = '#1f7a52'; ctx.beginPath(); ctx.arc(x, y, 10 + rand() * 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      // little temple + houses
      for (let i = 0; i < 5; i++) { const x = 60 + i * 200 + rand() * 60, y = H - 120; ctx.fillStyle = ['#ffffff', '#ffd6a5', '#ffadad'][i % 3]; ctx.fillRect(x, y, 34, 26); ctx.strokeRect(x, y, 34, 26); ctx.fillStyle = '#e76f51'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 17, y - 16); ctx.lineTo(x + 38, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    });
    plain('bg_rain_far', W, H, ctx => {
      let x = 0; while (x < W) { const w = 40 + rand() * 80, h = 100 + rand() * 180; ctx.fillStyle = '#2a2f66'; ctx.fillRect(x, H - h, w, h); ctx.fillStyle = 'rgba(255,230,150,0.55)'; for (let wy = H - h + 10; wy < H - 10; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rand() > 0.55) ctx.fillRect(wx, wy, 5, 7); x += w + 3; }
    });
    plain('bg_rain_near', W, H, ctx => {
      let x = 0; while (x < W) {
        const w = 80 + rand() * 70, h = 120 + rand() * 120; ctx.fillStyle = '#1e2150'; ctx.strokeStyle = 'rgba(10,10,20,0.6)'; ctx.lineWidth = 3; ctx.fillRect(x, H - h, w, h); ctx.strokeRect(x, H - h, w, h);
        ctx.fillStyle = 'rgba(255,220,120,0.8)'; for (let wy = H - h + 16; wy < H - 30; wy += 26) for (let wx = x + 10; wx < x + w - 16; wx += 22) if (rand() > 0.45) ctx.fillRect(wx, wy, 12, 14);
        if (rand() > 0.5) { const c = ['#ff5d9e', '#4ecdc4', '#ffd23f'][Math.floor(rand() * 3)]; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14; ctx.fillRect(x + 10, H - h + 8, w - 20, 10); ctx.shadowBlur = 0; }
        x += w + 4;
      }
    });
  };

  RR.makeAllTextures = function (scene) {
    RR.makeCharacterTextures(scene);
    RR.makeRickshawTextures(scene);
    RR.makePropTextures(scene);
    RR.makeFxTextures(scene);
    RR.makeBackgroundTextures(scene);
  };
})();
