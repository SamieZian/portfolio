// Level data. Each level is a short "recipe" of road pieces built by LevelBuilder.
// Coordinates are in pixels. y grows downward (higher on screen = smaller y).
window.RR = window.RR || {};

class LevelBuilder {
  constructor(startY) {
    this.x = 0;
    this.y = startY || 500;
    this.lines = [[{ x: -600, y: this.y }, { x: 0, y: this.y }]];
    this.objects = [];
    this.zones = [];
    this.finishX = null;
  }
  cur() { return this.lines[this.lines.length - 1]; }
  pt(x, y) { this.x = x; this.y = y; this.cur().push({ x, y }); return this; }

  flat(len) { return this.pt(this.x + len, this.y); }
  // Smooth slope. dy < 0 goes up, dy > 0 goes down.
  slope(len, dy) {
    const n = Math.max(2, Math.ceil(len / 40)), x0 = this.x, y0 = this.y;
    for (let i = 1; i <= n; i++) {
      const t = i / n, e = (1 - Math.cos(Math.PI * t)) / 2;
      this.pt(x0 + len * t, y0 + dy * e);
    }
    return this;
  }
  // A hump (h > 0) or a dip (h < 0) that returns to the same height.
  hill(len, h) {
    const n = Math.max(4, Math.ceil(len / 24)), x0 = this.x, y0 = this.y;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      this.pt(x0 + len * t, y0 - h * Math.sin(Math.PI * t));
    }
    this.y = y0;
    return this;
  }
  bumps(n, h, w, gap) { // speed breakers
    for (let i = 0; i < n; i++) { this.hill(w || 46, h || 12); this.flat(gap || 140); }
    return this;
  }
  potholes(n, d, w, gap) {
    for (let i = 0; i < n; i++) { this.hill(w || 70, -(d || 16)); this.flat(gap || 140); }
    return this;
  }
  waves(n, h, w) { for (let i = 0; i < n; i++) this.hill(w || 220, i % 2 === 0 ? h : -h * 0.6); return this; }
  ramp(len, h) { return this.pt(this.x + len, this.y - h); } // straight kicker for jumps
  gap(w, dy) { // a pit: road ends, starts again after w pixels
    const nx = this.x + w, ny = this.y + (dy || 0);
    this.lines.push([]);
    this.x = nx; this.y = ny;
    this.cur().push({ x: nx, y: ny });
    return this;
  }

  // ---- objects ----
  cow(dx, range, speed) { this.objects.push({ type: 'cow', x: this.x + (dx || 0), y: this.y, range: range || 0, speed: speed || 0.6 }); return this; }
  crates(n, dx) {
    for (let i = 0; i < n; i++) this.objects.push({ type: 'crate', x: this.x + (dx || 0) + (i % 3) * 30, y: this.y - 16 - Math.floor(i / 3) * 30 });
    return this;
  }
  seesaw(len) {
    len = len || 300;
    this.objects.push({ type: 'seesaw', x: this.x + len / 2 + 40, y: this.y - 34, len });
    return this.flat(len + 80);
  }
  bridge(w, planks) {
    this.objects.push({ type: 'bridge', x0: this.x, x1: this.x + w, y: this.y, n: planks || Math.round(w / 40) });
    return this.gap(w, 0);
  }
  // ---- betrayal pieces: they always behave the same way, so the second try is skill ----
  // Road that looks solid but crumbles a moment after you touch it. Keep moving!
  crumble(len) {
    const x0 = this.x, y0 = this.y;
    this.lines.push([]); this.x = x0 + len; this.cur().push({ x: this.x, y: y0 });
    this.objects.push({ type: 'crumble', x0, x1: x0 + len, y: y0, n: Math.max(3, Math.round(len / 40)) });
    return this;
  }
  // A cow that walks onto the road when you get close. HONK to make it move.
  ambush(dx) { this.objects.push({ type: 'ambush', x: this.x + (dx || 0), y: this.y }); return this; }
  // A palm tree that drops a coconut on you if you are too slow.
  palm(dx) { this.objects.push({ type: 'palm', x: this.x + (dx || 0), y: this.y }); return this; }
  // A finish line that is not a finish line.
  fakeFinish() {
    this.objects.push({ type: 'fakefinish', x: this.x + 60, y: this.y });
    this.flat(120);
    return this.crumble(200);
  }
  slippery(len) { this.zones.push({ type: 'slip', x0: this.x, x1: this.x + len }); return this; }
  wind(len, force) { this.zones.push({ type: 'wind', x0: this.x, x1: this.x + len, force: force || 0.0011 }); return this; }
  finish() { this.finishX = this.x + 80; this.objects.push({ type: 'finish', x: this.finishX, y: this.y }); return this.flat(1600); }

  build() { return { lines: this.lines, objects: this.objects, zones: this.zones, finishX: this.finishX, startX: 80, startY: this.lines[0][0].y }; }
}
RR.LevelBuilder = LevelBuilder;

RR.WORLDS = [
  { id: 1, name: 'Gully Lanes', sky: [0x5ec8f2, 0xbfeaf7], ground: 0x8a5a3b, road: 0x4a4a52, deco: 'city', needStars: 0 },
  { id: 2, name: 'Ghat Roads', sky: [0xf6a35c, 0xfde2a6], ground: 0x6b8e3a, road: 0x5a4a3a, deco: 'hills', needStars: 12 },
  { id: 3, name: 'Monsoon Madness', sky: [0x3b4a6b, 0x8296b5], ground: 0x4f6b4a, road: 0x3a3f4a, deco: 'rain', needStars: 30 }
];

// target = seconds needed for the time star. tip = hint shown at the start.
const L = (id, world, name, passengers, opts, recipe) => Object.assign({ id, world, name, passengers, roof: false, target: 30, tip: '' }, opts, { recipe });

RR.LEVELS = [
  // ---------------- World 1: Gully Lanes ----------------
  L(1, 1, 'First Fare', 1, { target: 10, tip: 'Hold GAS to drive. Watch your passenger\'s face: scared passengers jump out!' },
    b => b.flat(500).bumps(2, 7, 46, 220).flat(250).slope(320, -50).flat(200).slope(320, 50).flat(200).bumps(2, 9, 46, 200).finish()),
  L(2, 1, 'Speed Breakers', 2, { target: 14, tip: 'Ease off before each speed breaker. Calm driving calms them down.' },
    b => b.flat(400).bumps(4, 13, 46, 170).flat(240).bumps(3, 17, 50, 150).flat(200).bumps(3, 15, 46, 130).flat(200).finish()),
  L(3, 1, 'Honk Honk', 2, { target: 9, tip: 'A cow blocks the road? Press HONK (Space) to move it.' },
    b => b.flat(500).ambush(0).flat(600).bumps(2, 12).flat(300).ambush(0).flat(500).finish()),
  L(4, 1, 'Pothole Alley', 2, { target: 11, tip: 'Potholes jolt everyone. Slow down a little.' },
    b => b.flat(400).potholes(3, 16, 80, 150).bumps(2, 11).slope(260, -50).potholes(3, 17, 80, 160).slope(260, 50).flat(200).finish()),
  L(5, 1, 'Flyover', 2, { target: 7, tip: 'In the air: GAS tilts back, BRAKE tilts forward. Land flat for a SMOOTH bonus.' },
    b => b.flat(400).slope(600, -170).flat(260).ramp(130, 30).gap(140, 40).flat(300).slope(600, 130).bumps(2, 12).finish()),
  L(6, 1, 'Market Mayhem', 2, { target: 9, tip: 'Watch out for coconuts. Some trees are not friendly.' },
    b => b.flat(450).crates(3, 0).flat(380).palm(120).flat(420).ambush(0).flat(500).crates(5, 0).flat(450).potholes(2, 18).finish()),
  L(7, 1, 'Air Rickshaw', 2, { target: 7, tip: 'Two jumps. Build speed early, land on both wheels.' },
    b => b.flat(500).ramp(140, 40).gap(150, 30).flat(500).bumps(2, 12).flat(200).ramp(130, 45).gap(160, 20).flat(400).finish()),
  L(8, 1, 'Seesaw Street', 3, { target: 8, tip: 'Three passengers! Slow down on the seesaws and let them tip.' },
    b => b.flat(450).seesaw(320).flat(300).bumps(2, 12).flat(200).seesaw(360).flat(260).palm(60).flat(400).finish()),
  L(9, 1, 'Road Works', 3, { target: 13, tip: 'Some roads are not as solid as they look...' },
    b => b.flat(450).bumps(2, 12).flat(250).crumble(240).flat(400).potholes(2, 18).flat(200).crumble(280).flat(300).ambush(0).flat(300).bumps(3, 13, 46, 150).flat(200).finish()),
  L(10, 1, 'Gully Rush Hour', 3, { target: 15, tip: 'Rush hour! Everything you learned, in one ride.' },
    b => b.flat(400).bumps(3, 13).ambush(60).flat(450).ramp(140, 40).gap(150, 30).flat(420).crates(4, 0).flat(300).seesaw(320).flat(420).crumble(240).flat(300).potholes(2, 16).fakeFinish().flat(500).finish()),

  // ---------------- World 2: Ghat Roads ----------------
  L(11, 2, 'Hairpin Climb', 2, { target: 14, tip: 'Steep climbs. Lean forward (BRAKE in the air, DOWN key) so you do not flip.' },
    b => b.flat(400).slope(500, -200).flat(200).slope(500, -210).flat(260).bumps(2, 12).slope(700, 300).bumps(3, 14, 46, 140).flat(200).slope(400, 110).finish()),
  L(12, 2, 'Rope Bridge', 2, { target: 10, tip: 'The bridge breaks behind you. No stopping!' },
    b => b.flat(500).bridge(320).flat(400).bumps(2, 14).slope(400, -100).bridge(360).flat(200).potholes(3, 18).flat(200).finish()),
  L(13, 2, 'Valley Jump', 2, { target: 7, tip: 'A big jump. Keep the nose level in the air.' },
    b => b.flat(500).slope(300, -60).ramp(140, 30).gap(180, 60).slope(400, 120).flat(300).bumps(2, 12).flat(200).finish()),
  L(14, 2, 'Brake Test', 3, { target: 12, tip: 'Long way down. Brake gently or everyone screams.' },
    b => b.flat(300).slope(300, -150).flat(200).slope(800, 320).flat(150).potholes(3, 16).flat(200).slope(400, -100).flat(200).slope(500, 160).bumps(3, 12).finish()),
  L(15, 2, 'Coconut Grove', 2, { target: 10, tip: 'Coconut country. Speed past the palms, slow down for the bumps.' },
    b => b.flat(400).palm(80).flat(300).hill(400, 80).palm(0).flat(300).bumps(2, 14).palm(40).flat(350).hill(380, 70).palm(20).flat(400).finish()),
  L(16, 2, 'Roof Uncle', 2, { roof: true, target: 13, tip: 'Uncle rides on the roof. He scares easily. Very easily.' },
    b => b.flat(450).hill(380, 100).flat(300).bumps(2, 12).hill(420, 120).flat(300).ambush(0).flat(500).slope(400, -80).slope(400, 80).finish()),
  L(17, 2, 'Landslide', 3, { target: 11, tip: 'Rocks on the road and the road itself is falling apart.' },
    b => b.flat(400).slope(300, -80).crates(3, 60).slope(500, -160).crates(4, 0).flat(300).crumble(260).flat(200).potholes(2, 18).slope(500, 240).bumps(2, 13).flat(200).finish()),
  L(18, 2, 'Bridge Then Jump', 3, { target: 7, tip: 'Bridge, then a jump. Keep your speed up.' },
    b => b.flat(450).bridge(280).flat(300).ramp(140, 45).gap(200, 60).flat(400).bumps(2, 14).palm(60).flat(400).finish()),
  L(19, 2, 'Rollercoaster Ghat', 3, { target: 11, tip: 'Up and down, up and down. Do not let them fly.' },
    b => b.flat(400).waves(6, 70, 260).flat(300).potholes(2, 20).flat(200).ramp(130, 35).gap(150, 20).flat(400).finish()),
  L(20, 2, 'Ghat Gauntlet', 3, { roof: true, target: 17, tip: 'The mountain boss road. Roof Uncle is back. Trust nothing.' },
    b => b.flat(400).slope(400, -150).bridge(260).flat(200).slope(500, 200).bumps(2, 12).palm(60).flat(300).seesaw(320).flat(450).ramp(140, 42).gap(170, 40).flat(300).ambush(60).flat(500).crumble(240).flat(300).fakeFinish().flat(500).finish()),

  // ---------------- World 3: Monsoon Madness ----------------
  L(21, 3, 'First Rain', 2, { target: 9, tip: 'Wet roads are slippery. Gentle on the gas.' },
    b => b.flat(400).slippery(900).flat(500).bumps(2, 12).slope(400, -60).flat(300).slope(300, 60).slippery(600).flat(400).potholes(2, 16).finish()),
  L(22, 3, 'Puddle Hills', 2, { target: 10, tip: 'Slippery climbs need a run-up.' },
    b => b.flat(400).slippery(1300).hill(400, 90).flat(200).hill(450, 110).flat(300).bumps(2, 12).flat(200).palm(40).flat(300).finish()),
  L(23, 3, 'Windy Bridge', 2, { target: 7, tip: 'Strong wind pushes you back. And the bridge is old.' },
    b => b.flat(400).wind(1400, 0.0011).flat(300).bridge(300).flat(500).bumps(2, 12).flat(200).crumble(240).flat(400).finish()),
  L(24, 3, 'Flooded Dips', 3, { target: 13, tip: 'Deep flooded dips. Do not get stuck.' },
    b => b.flat(400).slippery(1200).potholes(4, 24, 120, 160).flat(300).bumps(2, 12).flat(200).ambush(0).flat(500).finish()),
  L(25, 3, 'Storm Seesaw', 3, { target: 6, tip: 'Wet seesaws in a storm. Slow and steady.' },
    b => b.flat(400).slippery(1100).seesaw(340).flat(200).seesaw(360).flat(300).palm(40).flat(300).finish()),
  L(26, 3, 'Mudslide', 3, { target: 12, tip: 'Slippery downhill, then a jump.' },
    b => b.flat(300).slope(300, -120).slippery(700).flat(500).slope(600, 200).flat(250).ramp(140, 36).gap(160, 30).flat(200).bumps(2, 13).flat(200).crumble(240).flat(400).finish()),
  L(27, 3, 'Cow Monsoon', 3, { target: 15, tip: 'Cows everywhere and the road is wet! Honk early.' },
    b => b.flat(400).slippery(1500).ambush(60).flat(450).cow(60, 160, 1.2).flat(450).ambush(0).flat(400).potholes(2, 18).ambush(0).flat(500).finish()),
  L(28, 3, 'Monsoon Jumps', 3, { roof: true, target: 8, tip: 'Three jumps with a roof rider. Land soft!' },
    b => b.flat(450).ramp(130, 40).gap(150, 30).flat(650).ramp(130, 42).gap(155, 30).flat(650).ramp(130, 42).gap(160, 20).flat(400).finish()),
  L(29, 3, 'Lightning Road', 3, { target: 11, tip: 'Wind, rain and roads that fall apart. Keep calm, drive fast.' },
    b => b.flat(400).bumps(2, 12).wind(700, 0.0009).slope(400, -120).bridge(260).flat(200).slippery(500).slope(500, 160).flat(150).crumble(260).flat(300).seesaw(320).flat(350).ramp(130, 40).gap(160, 40).flat(300).finish()),
  L(30, 3, 'The Last Fare', 3, { roof: true, target: 20, tip: 'The final ride. Everyone home. No excuses.' },
    b => b.flat(400).slippery(600).waves(3, 60, 240).ambush(40).flat(400).bridge(280).flat(200).palm(60).flat(350).wind(800, 0.001).slope(500, -140).ramp(120, 40).gap(165, 50).flat(450).seesaw(340).potholes(2, 22).crumble(260).flat(300).fakeFinish().flat(300).ambush(0).flat(500).finish())
];

RR.getLevel = function (id) { return RR.LEVELS.find(l => l.id === id); };

RR.buildLevel = function (level) {
  const b = new LevelBuilder(500);
  level.recipe(b);
  return b.build();
};

// ---- Daily Ride: a new level every day, made from the date (no server needed) ----
RR.dailyKey = function (d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

RR.makeDaily = function (key) {
  key = key || RR.dailyKey();
  let seed = 0;
  for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = function () { // mulberry32
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Each factory fixes its random values once, so the road is identical every time it is built.
  const factories = [
    () => { const n = 2 + Math.floor(rand() * 3), h = 10 + rand() * 6; return b => b.bumps(n, h); },
    () => { const n = 2 + Math.floor(rand() * 2), d = 14 + rand() * 8; return b => b.potholes(n, d); },
    () => { const up = 60 + rand() * 120, down = 60 + rand() * 100; return b => b.slope(400, -up).flat(200).slope(400, down); },
    () => { const n = 2 + Math.floor(rand() * 3), h = 40 + rand() * 40; return b => b.waves(n, h, 240); },
    () => { const w = 125 + rand() * 35; return b => b.flat(250).ramp(130, 40).gap(w, 30); },
    () => b => b.seesaw(320),
    () => { const r = 120 + rand() * 60, sp = 0.6 + rand() * 0.5; return b => b.cow(40, r, sp).flat(450); },
    () => { const n = 3 + Math.floor(rand() * 3); return b => b.crates(n, 0).flat(400); },
    () => { const w = 240 + Math.floor(rand() * 80); return b => b.bridge(w); },
    () => b => b.slippery(700).flat(300).bumps(2, 12),
    () => b => b.wind(700, 0.0009).flat(700),
    () => { const w = 200 + Math.floor(rand() * 80); return b => b.flat(200).crumble(w); },
    () => b => b.ambush(40).flat(500),
    () => b => b.palm(60).flat(400)
  ];
  const passengers = 2 + Math.floor(rand() * 2);
  const roof = rand() < 0.3;
  const world = 1 + Math.floor(rand() * 3);
  const plan = [];
  let lastIdx = -1;
  for (let i = 0; i < 7; i++) {
    let idx = Math.floor(rand() * factories.length);
    if (idx === lastIdx) idx = (idx + 1) % factories.length;
    lastIdx = idx;
    plan.push(factories[idx]());
  }
  const level = {
    id: 'daily-' + key, world, name: 'Daily Ride', dateKey: key, passengers, roof,
    target: 0, tip: 'Same road for everyone today. Share your time!', daily: true,
    recipe: b => { b.flat(450); plan.forEach(step => { step(b); b.flat(220); }); b.finish(); }
  };
  const probe = new LevelBuilder(500); level.recipe(probe);
  level.target = Math.round((probe.finishX / 360) + 2);
  return level;
};
