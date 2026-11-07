"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { dotTexture, rng } from "@/lib/three";
import type { Chapter } from "@/data/profile";

// One particle object that morphs through the story chapters as you scroll.
// Primary: the shape morph. Secondary: a burst outward mid transition (the "crack").
// Ambient: slow sway, mouse parallax, shimmer.

type Shape = Chapter["shape"];
type V = [number, number, number];

/* ---------- shape samplers: each fills N points ---------- */
function sampler(n: number, seed: number) {
  const r = rng(seed);
  const out = new Float32Array(n * 3);
  let i = 0;
  const put = (x: number, y: number, z: number) => { if (i < n) { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; i++; } };
  const ball = (c: V, rad: number, k: number, shell = 0.7) => {
    for (let j = 0; j < k; j++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const rr = rad * (r() < shell ? 1 : Math.cbrt(r()));
      put(c[0] + s * Math.cos(th) * rr, c[1] + u * rr, c[2] + s * Math.sin(th) * rr);
    }
  };
  const line = (a: V, b: V, k: number, jit = 0.02) => {
    for (let j = 0; j < k; j++) {
      const t = r();
      put(a[0] + (b[0] - a[0]) * t + (r() - 0.5) * jit, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * jit, a[2] + (b[2] - a[2]) * t + (r() - 0.5) * jit);
    }
  };
  const curve = (a: V, c1: V, c2: V, b: V, k: number) => {
    for (let j = 0; j < k; j++) {
      const t = r(), m = 1 - t;
      put(
        m * m * m * a[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * b[0],
        m * m * m * a[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * b[1],
        m * m * m * a[2] + 3 * m * m * t * c1[2] + 3 * m * t * t * c2[2] + t * t * t * b[2] + (r() - 0.5) * 0.02,
      );
    }
  };
  const box = (c: V, w: number, h: number, d: number, k: number, topScale = 1) => {
    for (let j = 0; j < k; j++) {
      const face = Math.floor(r() * 6);
      let x = r() - 0.5, y = r() - 0.5, z = r() - 0.5;
      if (face === 0) x = -0.5; else if (face === 1) x = 0.5; else if (face === 2) y = -0.5; else if (face === 3) y = 0.5; else if (face === 4) z = -0.5; else z = 0.5;
      const taper = 1 + (topScale - 1) * (y + 0.5); // ingot: top narrower than bottom
      put(c[0] + x * w * taper, c[1] + y * h, c[2] + z * d * taper);
    }
  };
  // bright wireframe edges so solid shapes read crisply
  const edges = (c: V, w: number, h: number, d: number, k: number, topScale = 1) => {
    const corner = (x: number, y: number, z: number): V => {
      const taper = y > 0 ? topScale : 1;
      return [c[0] + x * w * 0.5 * taper, c[1] + y * h * 0.5, c[2] + z * d * 0.5 * taper];
    };
    const pairs: [V, V][] = [];
    for (const y of [-1, 1]) {
      pairs.push([corner(-1, y, -1), corner(1, y, -1)], [corner(1, y, -1), corner(1, y, 1)], [corner(1, y, 1), corner(-1, y, 1)], [corner(-1, y, 1), corner(-1, y, -1)]);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) pairs.push([corner(x, -1, z), corner(x, 1, z)]);
    pairs.forEach(([a, b]) => line(a, b, Math.floor(k / 12), 0.012));
  };
  const fill = () => { while (i < n) ball([0, 0, 0], 0.05, 1); }; // safety: never leave points at origin unset
  return { out, put, ball, line, curve, box, edges, fill, r, count: () => i };
}

function build(shape: Shape, n: number): Float32Array {
  const s = sampler(n, shape.length * 977 + n);
  const q = (f: number) => Math.floor(n * f);
  switch (shape) {
    case "orb": {
      s.ball([0, 0, 0], 1.15, q(0.85), 0.8);
      s.ball([0, 0, 0], 1.9, q(0.15), 0); // halo dust
      break;
    }
    case "mcp": {
      const hub: V = [-1.5, 0, 0];
      s.ball(hub, 0.55, q(0.22), 0.85);
      for (let k = 0; k < 9; k++) {
        const a = (-0.62 + (k / 8) * 1.24) * Math.PI * 0.5;
        const p: V = [1.9 * Math.cos(a) + 0.3, 1.9 * Math.sin(a), 0];
        s.ball(p, 0.17, q(0.045), 0.9);
        s.curve([hub[0] + 0.5, hub[1], 0], [0.1, 0, 0], [p[0] - 1, p[1], 0], [p[0] - 0.18, p[1], 0], q(0.04));
      }
      break;
    }
    case "router": {
      const lv = [[-2.1], [-0.7], [0.6], [1.9]];
      const ys = [[0], [-0.9, 0.9], [-1.4, -0.5, 0.5, 1.4], [-1.6, -1.15, -0.7, -0.25, 0.25, 0.7, 1.15, 1.6]];
      for (let L = 0; L < 4; L++) ys[L].forEach((y) => s.ball([lv[L][0], y, 0], L === 0 ? 0.3 : 0.16 - L * 0.02, q(L === 0 ? 0.08 : 0.025), 0.9));
      for (let L = 0; L < 3; L++) ys[L].forEach((y, k) => {
        [ys[L + 1][k * 2], ys[L + 1][k * 2 + 1]].forEach((y2) => s.curve([lv[L][0], y, 0], [lv[L][0] + 0.6, y, 0], [lv[L + 1][0] - 0.6, y2, 0], [lv[L + 1][0], y2, 0], q(0.032)));
      });
      break;
    }
    case "queue": {
      for (let k = 0; k < 5; k++) s.box([-1.7, -1.1 + k * 0.55, 0], 0.9, 0.38, 0.5, q(0.07));
      for (let w = 0; w < 11; w++) {
        const y = -1.6 + w * 0.32;
        s.curve([-1.2, 0, 0], [-0.4, 0, 0], [-0.2, y, 0], [0.4, y, 0], q(0.016));
        s.line([0.4, y, 0], [2.3, y, 0], q(0.03), 0.015);
        s.ball([2.35, y, 0], 0.06, q(0.004), 1);
      }
      break;
    }
    case "bus": {
      s.line([-2.6, 0, 0], [2.6, 0, 0], q(0.3), 0.09);
      [-1.6, 0, 1.6].forEach((x) => { s.box([x, 1.25, 0], 0.9, 0.42, 0.4, q(0.08)); s.line([x, 1.02, 0], [x, 0.06, 0], q(0.03), 0.02); });
      [-0.8, 0.8].forEach((x) => { s.box([x, -1.25, 0], 0.9, 0.42, 0.4, q(0.08)); s.line([x, -1.02, 0], [x, -0.06, 0], q(0.03), 0.02); });
      break;
    }
    case "grid": {
      const cols = 12, rows = 7, per = Math.floor(n / (cols * rows));
      for (let c = 0; c < cols; c++) for (let r2 = 0; r2 < rows; r2++) s.box([-2.4 + c * 0.44, -1.35 + r2 * 0.45, 0], 0.24, 0.24, 0.24, per);
      break;
    }
    case "ingot": {
      s.edges([0, -0.35, 0], 2.9, 0.85, 1.35, q(0.3), 0.72);
      s.box([0, -0.35, 0], 2.9, 0.85, 1.35, q(0.34), 0.72);
      s.edges([0.25, 0.42, 0], 2.1, 0.6, 0.98, q(0.18), 0.72); // second bar stacked on top
      s.box([0.25, 0.42, 0], 2.1, 0.6, 0.98, q(0.18), 0.72);
      break;
    }
  }
  s.fill();
  if (shape === "ingot") tilt(s.out, -0.42, 0.5); // show the top faces of the stacked bars
  if (shape === "grid") tilt(s.out, -0.25, -0.35);
  return s.out;
}

function tilt(a: Float32Array, rx: number, ry: number) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2];
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    a[i] = x * cy + z1 * sy; a[i + 1] = y1; a[i + 2] = -x * sy + z1 * cy;
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Particles({ shapes, progress, mouse, n }: { shapes: Shape[]; progress: React.RefObject<number>; mouse: React.RefObject<{ x: number; y: number }>; n: number }) {
  const pointsRef = useRef<THREE.Points>(null);
  const groupRef = useRef<THREE.Group>(null);
  const tex = useMemo(() => dotTexture(), []);
  const targets = useMemo(() => shapes.map((sh) => build(sh, n)), [shapes, n]);
  const { geo, delay, dir } = useMemo(() => {
    const r = rng(11);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(targets[0].slice(), 3));
    const col = new Float32Array(n * 3);
    const acid = new THREE.Color("#c8ff2e"), bone = new THREE.Color("#f2f2ee");
    const delay = new Float32Array(n), dir = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      (r() < 0.38 ? acid : bone).toArray(col, i * 3);
      delay[i] = r();
      const u = r() * 2 - 1, th = r() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      dir[i * 3] = sq * Math.cos(th); dir[i * 3 + 1] = u; dir[i * 3 + 2] = sq * Math.sin(th);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, delay, dir };
  }, [targets, n]);

  useFrame((state) => {
    const pts = pointsRef.current, grp = groupRef.current;
    if (!pts || !grp) return;
    const t = Math.min(shapes.length - 1, Math.max(0, progress.current ?? 0));
    const k = Math.min(shapes.length - 2, Math.floor(t));
    const f = t - k;
    const A = targets[k], B = targets[k + 1];
    const arr = pts.geometry.attributes.position.array as Float32Array;
    const time = state.clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      // per point stagger so the morph ripples instead of snapping
      const local = Math.min(1, Math.max(0, (f - delay[i] * 0.35) / 0.65));
      const e = ease(local);
      const burst = Math.sin(local * Math.PI) * (0.55 + delay[i] * 0.6);
      const i3 = i * 3;
      const shimmer = Math.sin(time * 1.3 + delay[i] * 20) * 0.012;
      arr[i3] = A[i3] + (B[i3] - A[i3]) * e + dir[i3] * burst + shimmer;
      arr[i3 + 1] = A[i3 + 1] + (B[i3 + 1] - A[i3 + 1]) * e + dir[i3 + 1] * burst + shimmer;
      arr[i3 + 2] = A[i3 + 2] + (B[i3 + 2] - A[i3 + 2]) * e + dir[i3 + 2] * burst;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    // narrow screens: shrink the object so wide shapes still fit
    const narrow = state.viewport.aspect < 1;
    grp.scale.setScalar(narrow ? Math.min(1, state.viewport.aspect / 1.05) : Math.min(1, state.viewport.aspect / 1.9));
    grp.position.y = narrow ? 0.9 : 0;
    const m = mouse.current ?? { x: 0, y: 0 };
    grp.rotation.y += ((Math.sin(time * 0.25) * 0.18 + m.x * 0.35) - grp.rotation.y) * 0.05;
    grp.rotation.x += ((m.y * 0.25) - grp.rotation.x) * 0.05;
  });

  return (
    <group ref={groupRef}>
      <points ref={pointsRef} geometry={geo}>
        <pointsMaterial map={tex} size={0.055} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
    </group>
  );
}

export default function StoryScene({ shapes, progress, mouse }: { shapes: Shape[]; progress: React.RefObject<number>; mouse: React.RefObject<{ x: number; y: number }> }) {
  const n = typeof window !== "undefined" && window.innerWidth < 768 ? 2200 : 4200;
  return (
    <Canvas camera={{ position: [0, 0, 6], fov: 50 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
      <Particles shapes={shapes} progress={progress} mouse={mouse} n={n} />
    </Canvas>
  );
}
