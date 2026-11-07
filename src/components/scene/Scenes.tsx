"use client";
/* eslint-disable react-hooks/immutability -- three.js textures and materials are imperative objects, updated in effects and useFrame (standard react-three-fiber pattern) */
import { useCallback, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { Beam, Slab, clamp01, ease, phase, stg, useCardTexture, useChapter, useLogoTexture, useMats } from "./kit";

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const bez = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) => {
  const m = 1 - t;
  return out.set(m * m * a.x + 2 * m * t * c.x + t * t * b.x, m * m * a.y + 2 * m * t * c.y + t * t * b.y, m * m * a.z + 2 * m * t * c.z + t * t * b.z);
};

/* ---------- 0. Hero: a gold orb with an orbiting ring ---------- */
export function OrbScene() {
  const M = useMats(); const ch = useChapter();
  const orb = useRef<THREE.Mesh>(null), ring = useRef<THREE.Group>(null), moon = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    if (orb.current) { orb.current.rotation.y = t * 0.25; orb.current.scale.setScalar(stg(e, 0, 2)); }
    if (ring.current) { ring.current.rotation.z = Math.sin(t * 0.3) * 0.1; ring.current.scale.setScalar(stg(e, 1, 2)); }
    if (moon.current) moon.current.position.set(Math.cos(t * 0.7) * 1.75, 0, Math.sin(t * 0.7) * 1.75);
  });
  return (
    <group>
      <mesh ref={orb} material={M.gold}><sphereGeometry args={[1.15, 64, 64]} /></mesh>
      <group ref={ring} rotation-x={1.2}>
        <mesh material={M.espresso}><torusGeometry args={[1.75, 0.03, 16, 160]} /></mesh>
        <mesh ref={moon} material={M.porcelain}><sphereGeometry args={[0.16, 32, 32]} /></mesh>
      </group>
    </group>
  );
}

/* ---------- 1. Guavus: a cell tower streams data into a live dashboard ---------- */
export function TelecomScene() {
  const M = useMats(); const ch = useChapter();
  const rings = useRef<THREE.Mesh[]>([]), packets = useRef<THREE.Mesh[]>([]), bars = useRef<THREE.Mesh[]>([]), root = useRef<THREE.Group>(null);
  const ringMats = useMemo(() => [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: "#c4952f", metalness: 0.8, roughness: 0.3, transparent: true })), []);
  const top = useMemo(() => V(-1.5, 1.15), []), dash = useMemo(() => V(0.9, 0.55, 0.2), []), ctrl = useMemo(() => V(-0.3, 2.0, 0.4), []);
  const face = useCardTexture([{ text: "NWDAF · live", kind: "caps", color: "#85745f" }, { text: "+40%", kind: "big" }], 512, 256);
  const tmp = useMemo(() => V(0, 0), []);
  const base = [0.35, 0.55, 0.42, 0.75, 0.62, 0.95];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    if (root.current) root.current.scale.setScalar(stg(e, 0, 3));
    rings.current.forEach((r, i) => {
      if (!r) return; const c = (t * 0.45 + i / 3) % 1;
      r.scale.setScalar(0.15 + c * 1.6); ringMats[i].opacity = (1 - c) * 0.9;
    });
    packets.current.forEach((p, i) => { if (p) { bez(top, ctrl, dash, (t * 0.4 + i / 8) % 1, tmp); p.position.copy(tmp); } });
    bars.current.forEach((b, i) => { if (b) { const h = base[i] * (0.75 + 0.25 * Math.sin(t * 1.6 + i)) * stg(e, i, 6); b.scale.y = Math.max(0.001, h); b.position.y = -0.62 + h / 2; } });
  });
  return (
    <group ref={root}>
      {/* tower */}
      <mesh position={[-1.5, -0.2, 0]} material={M.espresso}><cylinderGeometry args={[0.05, 0.09, 2.7, 16]} /></mesh>
      {[-0.9, -0.2, 0.5].map((y, i) => <mesh key={i} position={[-1.5, y, 0]} rotation-z={i % 2 ? 0.5 : -0.5} material={M.espresso}><boxGeometry args={[0.6 - i * 0.12, 0.03, 0.03]} /></mesh>)}
      <mesh position={top} material={M.gold}><sphereGeometry args={[0.14, 32, 32]} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} ref={(m) => { if (m) rings.current[i] = m; }} position={top} material={ringMats[i]}><torusGeometry args={[0.5, 0.012, 12, 96]} /></mesh>)}
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} ref={(m) => { if (m) packets.current[i] = m; }} material={M.gold}><sphereGeometry args={[0.055, 16, 16]} /></mesh>)}
      {/* dashboard */}
      <group position={[1.15, -0.1, 0]} rotation-y={-0.35}>
        <Slab size={[2.2, 1.55, 0.08]} mat={M.porcelain} />
        <mesh position={[-0.35, 0.5, 0.05]}><planeGeometry args={[1.3, 0.65]} /><meshStandardMaterial map={face} transparent /></mesh>
        {base.map((_, i) => <mesh key={i} ref={(m) => { if (m) bars.current[i] = m; }} position={[-0.8 + i * 0.32, -0.3, 0.09]} material={i === 5 ? M.gold : M.espresso}><boxGeometry args={[0.18, 1, 0.06]} /></mesh>)}
      </group>
    </group>
  );
}

/* ---------- 2. Cogno: one campaign fans out over SQS + Lambda and lights up a sea of phones ---------- */
export function CampaignScene() {
  const M = useMats(); const ch = useChapter();
  const cols = 9, rows = 5;
  const screens = useMemo(() => Array.from({ length: cols * rows }, () => new THREE.MeshStandardMaterial({ color: "#3a2c22", emissive: "#e0b24f", emissiveIntensity: 0, roughness: 0.4 })), []);
  const phones = useRef<THREE.Group[]>([]), packets = useRef<THREE.Mesh[]>([]);
  const card = useCardTexture([{ text: "Campaign", kind: "caps", color: "#85745f" }, { text: "1M+ users", kind: "serif" }, { text: "send via SQS + Lambda", kind: "sans", color: "#3b2c22" }], 512, 320);
  const timer = useCardTexture([{ text: "runtime", kind: "caps", color: "#85745f" }, { text: "5h → 30m", kind: "serif" }], 512, 200);
  const lambda = useLogoTexture({ name: "lambda", letter: "λ", color: "#FF9900" });
  const from = useMemo(() => V(-1.15, 0.35), []), to = useMemo(() => V(-0.45, 0.1), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    const wave = (t * 0.45) % 1.4;
    phones.current.forEach((g, k) => {
      if (!g) return; const c = k % cols, r = Math.floor(k / cols);
      const s = stg(e, c + r, cols + rows); g.scale.setScalar(s);
      const lit = Math.max(0, 1 - Math.abs(wave - c / cols) * 5);
      screens[k].emissiveIntensity = 0.15 + lit * 1.4;
      g.position.z = lit * 0.12;
    });
    packets.current.forEach((p, i) => { if (p) p.position.copy(from).lerp(to, (t * 0.9 + i / 5) % 1); });
  });
  return (
    <group>
      <Slab size={[1.35, 0.85, 0.08]} mat={M.porcelain} face={card} position={[-1.85, 0.35, 0]} rotation-y={0.25} />
      <Slab size={[0.5, 0.5, 0.1]} mat={M.porcelain} face={lambda} faceInset={1} position={[-1.85, -0.5, 0]} rotation-y={0.25} />
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} ref={(m) => { if (m) packets.current[i] = m; }} material={M.gold}><sphereGeometry args={[0.045, 16, 16]} /></mesh>)}
      {Array.from({ length: cols * rows }, (_, k) => {
        const c = k % cols, r = Math.floor(k / cols);
        return (
          <group key={k} ref={(g) => { if (g) phones.current[k] = g; }} position={[-0.25 + c * 0.3, 0.95 - r * 0.46, 0]}>
            <RoundedBox args={[0.22, 0.4, 0.035]} radius={0.03} smoothness={3} material={M.espresso} />
            <mesh position={[0, 0, 0.019]} material={screens[k]}><planeGeometry args={[0.18, 0.33]} /></mesh>
          </group>
        );
      })}
      <Slab size={[1.15, 0.45, 0.05]} mat={M.paper} face={timer} position={[1.0, -1.5, 0.1]} rotation-z={0.04} />
    </group>
  );
}

/* ---------- 3. WizCommerce: orders and invoices travel between ERPs over Pub/Sub, each one stamped ---------- */
export function ErpScene() {
  const M = useMats(); const ch = useChapter();
  const qb = useLogoTexture({ name: "quickbooks", src: "/logos/quickbooks.svg" });
  const ns = useLogoTexture({ name: "netsuite", letter: "NetSuite", color: "#233a5e" });
  const sos = useLogoTexture({ name: "sos", letter: "SOS", color: "#2b1e16" });
  const pubsub = useLogoTexture({ name: "pubsub", src: "/logos/googlepubsub.svg" });
  const docTex = [
    useCardTexture([{ text: "Order", kind: "caps", color: "#85745f" }, { text: "#1042", kind: "serif" }], 256, 320),
    useCardTexture([{ text: "Invoice", kind: "caps", color: "#85745f" }, { text: "₹ synced", kind: "serif" }], 256, 320),
    useCardTexture([{ text: "Product", kind: "caps", color: "#85745f" }, { text: "SKU 7731", kind: "serif" }], 256, 320),
  ];
  const check = useCardTexture([{ text: "✓", kind: "big", color: "#1e1611" }], 256, 256);
  const nodes = useMemo(() => [V(-1.75, 0.85), V(1.75, 0.85), V(0, -1.35)], []);
  const hub = useMemo(() => V(0, 0.05, 0.3), []);
  const routes = [[0, 1], [1, 2], [2, 0], [0, 2], [1, 0], [2, 1]];
  const docs = useRef<THREE.Group[]>([]), badges = useRef<THREE.Group[]>([]), tiles = useRef<THREE.Group[]>([]);
  const tmp = useMemo(() => V(0, 0), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    tiles.current.forEach((g, i) => g && g.scale.setScalar(stg(e, i, 4)));
    const pulse = [0, 0, 0];
    docs.current.forEach((g, k) => {
      if (!g) return;
      const s = (t * 0.28 + k / routes.length) % 1;
      const [a, b] = routes[k];
      if (s < 0.5) bez(nodes[a], V((nodes[a].x + hub.x) / 2, (nodes[a].y + hub.y) / 2 + 0.5, 0.7), hub, s * 2, tmp);
      else bez(hub, V((nodes[b].x + hub.x) / 2, (nodes[b].y + hub.y) / 2 + 0.5, 0.7), nodes[b], (s - 0.5) * 2, tmp);
      g.position.copy(tmp).add(V(0, 0, 0.25));
      g.rotation.z = Math.sin(s * Math.PI * 2) * 0.25;
      g.scale.setScalar(Math.min(1, Math.sin(s * Math.PI) * 3) * stg(e, 3, 4));
      if (s > 0.9) pulse[b] = Math.max(pulse[b], 1 - (s - 0.9) * 10);
    });
    badges.current.forEach((g, i) => { if (g) g.scale.setScalar(0.6 + pulse[i] * 0.6); });
  });
  const faces = [qb, ns, sos];
  return (
    <group>
      <group position={hub}>
        <mesh material={M.gold}><torusGeometry args={[0.55, 0.045, 16, 96]} /></mesh>
        <Slab size={[0.5, 0.5, 0.1]} mat={M.porcelain} face={pubsub} faceInset={1} />
      </group>
      {nodes.map((n, i) => (
        <group key={i} position={n} ref={(g) => { if (g) tiles.current[i] = g; }}>
          <Slab size={[0.8, 0.8, 0.14]} mat={M.porcelain} face={faces[i]} faceInset={1} />
          <group ref={(g) => { if (g) badges.current[i] = g; }} position={[0.42, 0.42, 0.12]}>
            <mesh rotation-x={Math.PI / 2} material={M.gold}><cylinderGeometry args={[0.16, 0.16, 0.04, 32]} /></mesh>
            <mesh position={[0, 0, 0.022]}><planeGeometry args={[0.26, 0.26]} /><meshStandardMaterial map={check} transparent /></mesh>
          </group>
        </group>
      ))}
      {routes.map((_, k) => (
        <group key={k} ref={(g) => { if (g) docs.current[k] = g; }}>
          <Slab size={[0.36, 0.46, 0.012]} mat={M.paper} face={docTex[k % 3]} />
        </group>
      ))}
    </group>
  );
}

/* ---------- 4. Clientell MCP: an agent question fans out to the right apps, answers merge back ---------- */
const APPS = [
  { name: "gmail", src: "/logos/gmail.svg" }, { name: "outlook", letter: "O", color: "#0078D4" }, { name: "calendar", src: "/logos/googlecalendar.svg" },
  { name: "drive", src: "/logos/googledrive.svg" }, { name: "sharepoint", letter: "S", color: "#038387" }, { name: "teams", letter: "T", color: "#6264A7" },
  { name: "dropbox", src: "/logos/dropbox.svg" }, { name: "jira", src: "/logos/jira.svg" },
];
const HIT = [0, 3, 7]; // gmail, drive, jira answer this question

function AppTile({ app, position, index, register }: { app: (typeof APPS)[number]; position: THREE.Vector3; index: number; register: (i: number, g: THREE.Group | null) => void }) {
  const M = useMats(); const tex = useLogoTexture(app);
  return (
    <group position={position} ref={(g) => register(index, g)}>
      <Slab size={[0.5, 0.5, 0.1]} mat={M.porcelain} face={tex} faceInset={1} />
    </group>
  );
}

export function McpScene() {
  const M = useMats(); const ch = useChapter();
  const chat = useCardTexture([{ text: "AI agent · asks", kind: "caps", color: "#85745f" }, { text: "Find the Q3 contract", kind: "serif" }, { text: "and its Jira ticket.", kind: "serif" }], 640, 320);
  const answer = useCardTexture([{ text: "Answer · 3 sources merged", kind: "caps", color: "#85745f" }, { text: "✓ Ready in one reply", kind: "sans" }], 640, 200);
  const chipTex = useCardTexture([{ text: "result", kind: "caps", color: "#85745f" }, { text: "✓", kind: "serif" }], 256, 160);
  const pos = useMemo(() => APPS.map((_, i) => { const a = ((-62 + (i / 7) * 124) * Math.PI) / 180; return V(0.25 + 1.75 * Math.cos(a), 1.75 * Math.sin(a), 0); }), []);
  const src = useMemo(() => V(-0.6, 0.15, 0.05), []);
  const cyc = useRef(0);
  const tiles = useRef<THREE.Group[]>([]), chips = useRef<THREE.Group[]>([]), ans = useRef<THREE.Group>(null), card = useRef<THREE.Group>(null);
  const register = useCallback((i: number, g: THREE.Group | null) => { if (g) tiles.current[i] = g; }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    cyc.current = (t / 5) % 1;
    const c = cyc.current;
    if (card.current) card.current.scale.setScalar(stg(e, 0, 3));
    tiles.current.forEach((g, i) => {
      if (!g) return;
      const hit = HIT.includes(i) ? ease(phase(c, 0.22, 0.32)) * (1 - phase(c, 0.85, 0.95)) : 0;
      g.scale.setScalar(stg(e, i + 1, APPS.length + 1) * (1 + hit * 0.18));
      g.position.z = hit * 0.3;
      g.rotation.y = Math.sin(t * 0.8 + i) * 0.12;
    });
    chips.current.forEach((g, k) => {
      if (!g) return; const p = ease(phase(c, 0.38, 0.72));
      g.position.copy(pos[HIT[k]]).lerp(src, p).add(V(0, 0, 0.35));
      g.scale.setScalar(p > 0 && p < 1 ? 1 : 0.0001);
    });
    if (ans.current) ans.current.scale.setScalar(Math.max(0.0001, ease(phase(c, 0.72, 0.82)) * (1 - phase(c, 0.95, 1))));
  });
  return (
    <group>
      <group ref={card} position={[-1.55, 0.15, 0]}>
        <Slab size={[1.9, 0.95, 0.1]} mat={M.porcelain} face={chat} />
      </group>
      <group ref={ans} position={[-1.55, -0.95, 0.15]}>
        <Slab size={[1.7, 0.53, 0.06]} mat={M.gold} />
        <mesh position={[0, 0, 0.032]}><planeGeometry args={[1.6, 0.48]} /><meshStandardMaterial map={answer} transparent /></mesh>
      </group>
      {HIT.map((h) => <Beam key={h} a={src} b={pos[h]} grow={() => ease(phase(cyc.current, 0.05, 0.25)) * (1 - phase(cyc.current, 0.75, 0.85))} mat={M.gold} radius={0.018} />)}
      {APPS.map((app, i) => <AppTile key={app.name} app={app} position={pos[i]} index={i} register={register} />)}
      {HIT.map((h, k) => (
        <group key={h} ref={(g) => { if (g) chips.current[k] = g; }}>
          <Slab size={[0.34, 0.22, 0.02]} mat={M.paper} face={chipTex} />
        </group>
      ))}
    </group>
  );
}

/* ---------- 5. Router: a query drops through a classifier funnel into the right lane; the 225KB prompt is pushed aside ---------- */
export function RouterScene() {
  const M = useMats(); const ch = useChapter();
  const prompt = useCardTexture([{ text: "unified prompt", kind: "caps", color: "#85745f" }, { text: "225KB", kind: "big" }], 512, 512);
  const query = useCardTexture([{ text: "query", kind: "caps", color: "#85745f" }, { text: "Q3 docs?", kind: "serif" }], 256, 160);
  const ctxLabel = useCardTexture([{ text: "context per query", kind: "caps", color: "#85745f" }, { text: "−95%", kind: "serif" }], 512, 200);
  const lanes = useMemo(() => [V(-1.4, -1.35), V(-0.25, -1.4), V(0.9, -1.35)], []);
  const names = ["Email", "Docs", "Tickets"].map((n) => n);
  const laneTex = [useCardTexture([{ text: names[0], kind: "label" }], 512, 96), useCardTexture([{ text: names[1], kind: "label" }], 512, 96), useCardTexture([{ text: names[2], kind: "label" }], 512, 96)];
  const funnelTop = useMemo(() => V(-0.25, 0.95), []), funnelBot = useMemo(() => V(-0.25, 0.15), []);
  const card = useRef<THREE.Group>(null), stack = useRef<THREE.Group>(null), fill = useRef<THREE.Mesh>(null), funnel = useRef<THREE.Group>(null);
  const tmp = useMemo(() => V(0, 0), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence, c = (t / 5) % 1;
    if (funnel.current) funnel.current.scale.setScalar(stg(e, 0, 3));
    const g = card.current;
    if (g) {
      if (c < 0.3) g.position.lerpVectors(V(-0.25, 2.2), funnelTop, ease(phase(c, 0, 0.3)));
      else if (c < 0.45) g.position.lerpVectors(funnelTop, funnelBot, ease(phase(c, 0.3, 0.45)));
      else { bez(funnelBot, V(-0.25, -0.6, 0.3), lanes[1].clone().add(V(0, 0.35)), ease(phase(c, 0.45, 0.75)), tmp); g.position.copy(tmp); }
      g.rotation.z = Math.sin(t * 3) * 0.08;
      g.scale.setScalar((1 - phase(c, 0.8, 0.9)) * stg(e, 1, 3) + 0.0001);
    }
    if (stack.current) {
      const push = ease(phase(c, 0.12, 0.35)) * (1 - ease(phase(c, 0.88, 1)));
      stack.current.position.set(1.65 + push * 0.9, 0.55 - push * 0.2, -push * 0.6);
      stack.current.rotation.set(0, -0.3 - push * 0.6, -push * 0.35);
      stack.current.scale.setScalar(stg(e, 2, 3));
    }
    if (fill.current) { const k = 1 - 0.95 * ease(phase(c, 0.35, 0.65)) * (1 - phase(c, 0.92, 1)); fill.current.scale.x = k; fill.current.position.x = -1.1 + 1.1 * k; }
  });
  return (
    <group>
      <group ref={funnel}>
        <mesh position={[-0.25, 0.55, 0]} material={M.porcelain}><cylinderGeometry args={[0.72, 0.13, 0.85, 64, 1, true]} /></mesh>
        <mesh position={[-0.25, 0.975, 0]} rotation-x={Math.PI / 2} material={M.gold}><torusGeometry args={[0.72, 0.025, 12, 96]} /></mesh>
        {lanes.map((l, i) => {
          const a = V(-0.25, 0.1), b = l.clone().add(V(0, 0.3));
          return <Beam key={i} a={a} b={b} grow={() => 1} mat={i === 1 ? M.gold : M.espresso} radius={0.02} />;
        })}
        {lanes.map((l, i) => (
          <group key={i} position={l}>
            <mesh material={i === 1 ? M.gold : M.porcelain}><cylinderGeometry args={[0.3, 0.24, 0.4, 48]} /></mesh>
            <mesh position={[0, -0.38, 0.25]}><planeGeometry args={[0.7, 0.22]} /><meshStandardMaterial map={laneTex[i]} transparent /></mesh>
          </group>
        ))}
      </group>
      <group ref={card}><Slab size={[0.42, 0.27, 0.02]} mat={M.paper} face={query} /></group>
      <group ref={stack}>
        {Array.from({ length: 7 }, (_, i) => <Slab key={i} size={[1.0, 1.3, 0.015]} mat={M.paper} position={[i * 0.012, i * 0.015, -i * 0.03]} face={i === 0 ? prompt : undefined} />)}
      </group>
      <group position={[0.75, 1.75, 0]}>
        <mesh position={[0, 0.27, 0]}><planeGeometry args={[1.25, 0.5]} /><meshStandardMaterial map={ctxLabel} transparent /></mesh>
        <Slab size={[2.2, 0.12, 0.05]} mat={M.paper} />
        <mesh ref={fill} position={[0, 0, 0.03]} material={M.gold}><boxGeometry args={[2.2, 0.1, 0.03]} /></mesh>
      </group>
    </group>
  );
}

/* ---------- 6. Async: a Redis queue feeds 11 worker belts; the p95 dial swings from 900 to 250ms ---------- */
export function AsyncScene() {
  const M = useMats(); const ch = useChapter();
  const redis = useLogoTexture({ name: "redis", letter: "R", color: "#DC382D" });
  const gaugeTex = useCardTexture([{ text: "p95", kind: "caps", color: "#85745f" }, { text: "250ms", kind: "serif" }, { text: "was 900ms", kind: "sans", color: "#85745f" }], 512, 320);
  const belts = useRef<THREE.Group[]>([]), tickets = useRef<THREE.Group[]>([]), needle = useRef<THREE.Group>(null), queue = useRef<THREE.Group>(null);
  const speeds = useMemo(() => Array.from({ length: 22 }, (_, i) => 0.25 + ((i * 37) % 11) / 22), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence;
    if (queue.current) queue.current.scale.setScalar(stg(e, 0, 3));
    belts.current.forEach((g, i) => g && g.scale.set(Math.max(0.001, stg(e, i, 11)), 1, 1));
    tickets.current.forEach((g, k) => {
      if (!g) return; const lane = k % 11;
      const s = (t * speeds[k] + k * 0.37) % 1;
      g.position.set(-1.15 + s * 2.6, 1.3 - lane * 0.26 + 0.05, 0.06);
      g.scale.setScalar(Math.min(1, Math.sin(s * Math.PI) * 4) * stg(e, 2, 3));
    });
    if (needle.current) needle.current.rotation.z = 1.15 - 2.2 * ease(clamp01((e - 0.55) / 0.45));
  });
  return (
    <group>
      <group ref={queue} position={[-1.85, 0, 0]}>
        <Slab size={[0.55, 0.55, 0.1]} mat={M.porcelain} face={redis} faceInset={1} position={[0, 0.85, 0]} />
        {Array.from({ length: 5 }, (_, i) => <Slab key={i} size={[0.6, 0.16, 0.3]} mat={i % 2 ? M.espresso : M.porcelain} position={[0, 0.3 - i * 0.22, 0]} />)}
      </group>
      {Array.from({ length: 11 }, (_, i) => (
        <group key={i} position={[0.15, 1.3 - i * 0.26, 0]}>
          <group ref={(g) => { if (g) belts.current[i] = g; }}>
            <mesh material={M.espresso}><boxGeometry args={[2.7, 0.035, 0.12]} /></mesh>
          </group>
        </group>
      ))}
      {Array.from({ length: 22 }, (_, k) => <group key={k} ref={(g) => { if (g) tickets.current[k] = g; }}><Slab size={[0.16, 0.1, 0.02]} mat={k % 5 === 0 ? M.gold : M.paper} /></group>)}
      <group position={[2.3, -1.0, 0.2]}>
        <mesh rotation-x={Math.PI / 2} material={M.porcelain}><cylinderGeometry args={[0.62, 0.62, 0.07, 64]} /></mesh>
        <mesh position={[0, 0, 0.04]} material={M.gold}><torusGeometry args={[0.5, 0.02, 12, 64, Math.PI]} /></mesh>
        <group ref={needle} position={[0, 0, 0.06]}>
          <mesh position={[0, 0.22, 0]} material={M.espresso}><boxGeometry args={[0.03, 0.44, 0.02]} /></mesh>
        </group>
        <mesh position={[0, 0, 0.08]} material={M.gold}><sphereGeometry args={[0.05, 16, 16]} /></mesh>
        <mesh position={[0, 0.98, 0]}><planeGeometry args={[1.2, 0.75]} /><meshStandardMaterial map={gaugeTex} transparent /></mesh>
      </group>
    </group>
  );
}

/* ---------- 7. Kotak: a loan file hops through KYC, gold valuation, sanction stamp and disbursement ---------- */
export function LoansScene() {
  const M = useMats(); const ch = useChapter();
  const idTex = useCanvasTextureId();
  const sanctionTex = useCardTexture([{ text: "loan file", kind: "caps", color: "#85745f" }, { text: "Sanctioned", kind: "serif", color: "#9a3b2a" }], 384, 256);
  const fileTex = useCardTexture([{ text: "loan file", kind: "caps", color: "#efe8dc" }], 256, 128);
  const labels = ["KYC", "Valuation", "Sanction", "Disbursal"].map((l) => l);
  const labelTex = [useCardTexture([{ text: labels[0], kind: "label" }], 512, 96), useCardTexture([{ text: labels[1], kind: "label" }], 512, 96), useCardTexture([{ text: labels[2], kind: "label" }], 512, 96), useCardTexture([{ text: labels[3], kind: "label" }], 512, 96)];
  const xs = [-2.05, -0.7, 0.65, 2.0];
  const scan = useRef<THREE.Mesh>(null), beam = useRef<THREE.Group>(null), panL = useRef<THREE.Group>(null), panR = useRef<THREE.Group>(null);
  const stamp = useRef<THREE.Group>(null), coins = useRef<THREE.Mesh[]>([]), file = useRef<THREE.Group>(null), key = useRef<THREE.Group>(null), stations = useRef<THREE.Group[]>([]);
  const markMat = useMemo(() => new THREE.MeshStandardMaterial({ map: sanctionTex, transparent: true, opacity: 0 }), [sanctionTex]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, e = ch.current.presence, c = (t / 6) % 1;
    stations.current.forEach((g, i) => g && g.scale.setScalar(stg(e, i, 5)));
    if (scan.current) scan.current.position.y = Math.sin(t * 2.2) * 0.26;
    const tilt = Math.sin(t * 1.3) * 0.12;
    if (beam.current) beam.current.rotation.z = tilt;
    if (panL.current) panL.current.position.set(-0.55 * Math.cos(tilt), -0.55 * Math.sin(tilt) - 0.32, 0);
    if (panR.current) panR.current.position.set(0.55 * Math.cos(tilt), 0.55 * Math.sin(tilt) - 0.32, 0);
    const hit = phase(c, 0.45, 0.55);
    if (stamp.current) stamp.current.position.y = 0.55 - 0.42 * Math.sin(hit * Math.PI);
    markMat.opacity = c > 0.5 ? 1 - phase(c, 0.92, 1) : 0;
    coins.current.forEach((m, i) => { if (m) { const s = (t * 0.6 + i / 4) % 1; m.position.set(-0.15 + i * 0.1, 0.9 - s * 1.1, 0.12); m.rotation.z = s * 6; m.scale.setScalar(Math.min(1, (1 - s) * 5)); } });
    if (file.current) {
      const seg = Math.min(2.999, c * 3), k = Math.floor(seg), f = ease(seg - k);
      file.current.position.set(xs[k] + (xs[k + 1] - xs[k]) * f, 1.25 + Math.sin(f * Math.PI) * 0.45, 0.3);
      file.current.rotation.z = Math.sin(f * Math.PI) * -0.2;
      file.current.scale.setScalar(stg(e, 4, 5));
    }
    if (key.current) { key.current.rotation.y = t * 0.8; key.current.position.y = 1.55 + Math.sin(t * 1.4) * 0.06; }
  });
  return (
    <group>
      {/* KYC: ID card with a scanning line */}
      <group position={[xs[0], -0.35, 0]} ref={(g) => { if (g) stations.current[0] = g; }}>
        <Slab size={[0.95, 0.62, 0.03]} mat={M.porcelain} face={idTex} rotation-y={0.25} />
        <mesh ref={scan} position={[0, 0, 0.06]} material={M.gold}><boxGeometry args={[1.0, 0.018, 0.01]} /></mesh>
        <mesh position={[0, -0.62, 0]}><planeGeometry args={[0.8, 0.25]} /><meshStandardMaterial map={labelTex[0]} transparent /></mesh>
      </group>
      {/* Valuation: balance scale weighing gold */}
      <group position={[xs[1], -0.55, 0]} ref={(g) => { if (g) stations.current[1] = g; }}>
        <mesh position={[0, -0.45, 0]} material={M.espresso}><cylinderGeometry args={[0.3, 0.36, 0.08, 48]} /></mesh>
        <mesh position={[0, 0.1, 0]} material={M.espresso}><cylinderGeometry args={[0.035, 0.035, 1.1, 16]} /></mesh>
        <group position={[0, 0.62, 0]}>
          <group ref={beam}><mesh material={M.gold}><boxGeometry args={[1.2, 0.04, 0.04]} /></mesh></group>
          <group ref={panL}>
            <mesh material={M.gold}><cylinderGeometry args={[0.26, 0.22, 0.04, 40]} /></mesh>
            <RoundedBox args={[0.34, 0.13, 0.18]} radius={0.04} position={[0, 0.09, 0]} material={M.gold} />
          </group>
          <group ref={panR}>
            <mesh material={M.gold}><cylinderGeometry args={[0.26, 0.22, 0.04, 40]} /></mesh>
            <mesh position={[0, 0.08, 0]} material={M.espresso}><cylinderGeometry args={[0.09, 0.09, 0.12, 24]} /></mesh>
          </group>
        </group>
        <mesh position={[0, -0.72, 0]}><planeGeometry args={[0.8, 0.25]} /><meshStandardMaterial map={labelTex[1]} transparent /></mesh>
      </group>
      {/* Sanction: stamp comes down on the loan file */}
      <group position={[xs[2], -0.45, 0]} ref={(g) => { if (g) stations.current[2] = g; }}>
        <Slab size={[0.8, 0.95, 0.02]} mat={M.paper} rotation-x={-0.25} />
        <mesh position={[0, -0.05, 0.03]} rotation-x={-0.25} material={markMat}><planeGeometry args={[0.72, 0.48]} /></mesh>
        <group ref={stamp} position={[0.05, 0.55, 0.35]}>
          <RoundedBox args={[0.42, 0.12, 0.3]} radius={0.03} position={[0, -0.12, 0]} material={M.espresso} />
          <mesh position={[0, 0.1, 0]} material={M.gold}><cylinderGeometry args={[0.06, 0.06, 0.32, 20]} /></mesh>
          <mesh position={[0, 0.3, 0]} material={M.gold}><sphereGeometry args={[0.1, 24, 24]} /></mesh>
        </group>
        <mesh position={[0, -0.72, 0]}><planeGeometry args={[0.8, 0.25]} /><meshStandardMaterial map={labelTex[2]} transparent /></mesh>
      </group>
      {/* Disbursement: coins drop into a bank card */}
      <group position={[xs[3], -0.45, 0]} ref={(g) => { if (g) stations.current[3] = g; }}>
        <Slab size={[0.95, 0.6, 0.03]} mat={M.espresso} rotation-y={-0.25} />
        <RoundedBox args={[0.16, 0.12, 0.02]} radius={0.02} position={[-0.25, 0.06, 0.03]} material={M.gold} />
        {Array.from({ length: 4 }, (_, i) => <mesh key={i} ref={(m) => { if (m) coins.current[i] = m; }} rotation-x={Math.PI / 2} material={M.gold}><cylinderGeometry args={[0.11, 0.11, 0.025, 32]} /></mesh>)}
        <mesh position={[0, -0.62, 0]}><planeGeometry args={[0.8, 0.25]} /><meshStandardMaterial map={labelTex[3]} transparent /></mesh>
      </group>
      {/* the loan file travelling between stations */}
      <group ref={file}><Slab size={[0.5, 0.34, 0.06]} mat={M.caramel} face={fileTex} /></group>
      {/* vehicle loan: a car key */}
      <group ref={key} position={[2.45, 1.55, 0]} scale={0.9}>
        <mesh position={[-0.32, 0, 0]} material={M.gold}><torusGeometry args={[0.12, 0.03, 12, 40]} /></mesh>
        <RoundedBox args={[0.3, 0.36, 0.09]} radius={0.06} material={M.espresso} />
        <mesh position={[0.36, 0, 0]} material={M.gold}><boxGeometry args={[0.45, 0.07, 0.03]} /></mesh>
      </group>
    </group>
  );
}

/** ID card face: photo block, name lines and a verified tick */
function useCanvasTextureId() {
  return useCardTexture([{ text: "KYC · identity", kind: "caps", color: "#85745f" }, { text: "Verified ✓", kind: "serif", color: "#1e1611" }, { text: "PAN · Aadhaar · address", kind: "sans", color: "#85745f" }], 512, 320);
}
