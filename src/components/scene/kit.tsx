"use client";
/* eslint-disable react-hooks/immutability -- three.js textures and materials are imperative objects, updated in effects and useFrame (standard react-three-fiber pattern) */
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/* ---------- motion helpers ---------- */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** child i of n enters a little after the one before it (stagger inside a 0..1 presence) */
export const stg = (presence: number, i: number, n: number) => ease(clamp01((presence - (i / Math.max(n, 1)) * 0.45) / 0.55));
/** 0..1 sub phase of a looping cycle: phase(t, 0.2, 0.5) ramps between 20% and 50% of the loop */
export const phase = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/* ---------- chapter wrapper: enters from below, exits upward, tilts as it passes ---------- */
type ChapterState = { presence: number; p: number };
const ChapterCtx = createContext<React.RefObject<ChapterState> | null>(null);
export const useChapter = () => useContext(ChapterCtx)!;

export function Chapter({ index, progress, children }: { index: number; progress: React.RefObject<number>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const st = useRef<ChapterState>({ presence: 0, p: 0 });
  useFrame(() => {
    const p = (progress.current ?? 0) - index;
    const e = ease(clamp01(1 - Math.abs(p)));
    st.current.presence = e; st.current.p = p;
    const grp = g.current; if (!grp) return;
    grp.visible = e > 0.002;
    grp.scale.setScalar(0.6 + 0.4 * e);
    grp.position.y = p * 1.8;
    grp.rotation.y = p * 0.7;
  });
  return <ChapterCtx.Provider value={st}><group ref={g}>{children}</group></ChapterCtx.Provider>;
}

/* ---------- materials (one shared set) ---------- */
export function useMats() {
  return useMemo(() => ({
    gold: new THREE.MeshPhysicalMaterial({ color: "#c4952f", metalness: 1, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.15, envMapIntensity: 1.7 }),
    porcelain: new THREE.MeshPhysicalMaterial({ color: "#f5efe5", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 }),
    espresso: new THREE.MeshPhysicalMaterial({ color: "#2b1e16", roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2 }),
    paper: new THREE.MeshStandardMaterial({ color: "#fbf7ef", roughness: 0.9 }),
    caramel: new THREE.MeshPhysicalMaterial({ color: "#b0703c", roughness: 0.35, clearcoat: 0.8 }),
  }), []);
}

/* ---------- canvas textures: labels and logos drawn with the site fonts ---------- */
function cssFont(varName: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, f: { sans: string; serif: string; mono: string }) => void;

/** a CanvasTexture that redraws once web fonts are ready */
export function useCanvasTexture(w: number, h: number, draw: Draw, key = "") {
  const tex = useMemo(() => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.name = key;
    return t;
  }, [w, h, key]);
  useEffect(() => {
    const paint = () => {
      const c = tex.image as HTMLCanvasElement; const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h, { sans: cssFont("--font-geist-sans", "sans-serif"), serif: cssFont("--font-serif", "serif"), mono: cssFont("--font-geist-mono", "monospace") });
      tex.needsUpdate = true;
    };
    paint();
    document.fonts?.ready.then(paint);
    const onRepaint = () => paint();
    tex.addEventListener("repaint" as never, onRepaint);
    return () => tex.removeEventListener("repaint" as never, onRepaint);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex]);
  return tex;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** square app tile face: real logo (svg in /public/logos) or a brand coloured letter.
 *  The logo is part of every repaint, so a later font-ready repaint can't wipe it. */
export function useLogoTexture(logo: { src?: string; color?: string; letter?: string; name: string }) {
  const img = useMemo(() => {
    if (!logo.src || typeof Image === "undefined") return null;
    const i = new Image(); i.src = logo.src; return i;
  }, [logo.src]);
  const tex = useCanvasTexture(256, 256, (ctx, w, h, f) => {
    ctx.fillStyle = logo.color && logo.letter ? logo.color : "#ffffff";
    roundRect(ctx, 0, 0, w, h, 46); ctx.fill();
    if (logo.letter) {
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `600 ${logo.letter.length > 2 ? 64 : 120}px ${f.sans}`; ctx.fillText(logo.letter, w / 2, h / 2 + 6);
    }
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, 56, 56, 144, 144);
  }, logo.name);
  useEffect(() => {
    if (!img) return;
    const repaint = () => tex.dispatchEvent({ type: "repaint" } as never);
    if (img.complete) repaint(); else img.addEventListener("load", repaint);
    return () => img.removeEventListener("load", repaint);
  }, [img, tex]);
  return tex;
}

/* ---------- props ---------- */
/** rounded slab with a printed front face (cards, documents, tiles) */
export function Slab({ size, mat, face, faceInset = 0.92, ...rest }:
  { size: [number, number, number]; mat: THREE.Material; face?: THREE.Texture; faceInset?: number } & React.ComponentProps<"group">) {
  const [w, h, d] = size;
  return (
    <group {...rest}>
      <RoundedBox args={size} radius={Math.min(w, h, d) * 0.45} smoothness={4} material={mat} />
      {face && (
        <mesh position={[0, 0, d / 2 + 0.002]}>
          <planeGeometry args={[w * faceInset, h * faceInset]} />
          <meshStandardMaterial map={face} transparent roughness={0.6} />
        </mesh>
      )}
    </group>
  );
}

/** label card texture: small caps header + main line(s) */
export function useCardTexture(lines: { text: string; kind: "caps" | "serif" | "sans" | "big" | "label"; color?: string }[], w = 512, h = 256, bg = "rgba(0,0,0,0)") {
  return useCanvasTexture(w, h, (ctx, W, H, f) => {
    if (bg !== "rgba(0,0,0,0)") { ctx.fillStyle = bg; roundRect(ctx, 0, 0, W, H, 24); ctx.fill(); }
    let y = 0.18 * H;
    for (const l of lines) {
      ctx.fillStyle = l.color ?? "#1e1611"; ctx.textAlign = "left"; ctx.textBaseline = "top";
      if (l.kind === "label") { ctx.font = `500 ${H * 0.42}px ${f.mono}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(l.text.toUpperCase(), W / 2, H / 2); continue; }
      if (l.kind === "caps") { ctx.font = `500 ${H * 0.1}px ${f.mono}`; ctx.fillText(l.text.toUpperCase().split("").join(String.fromCharCode(8202)), W * 0.08, y); y += H * 0.16; }
      else if (l.kind === "serif") { ctx.font = `400 ${H * 0.24}px ${f.serif}`; ctx.fillText(l.text, W * 0.08, y); y += H * 0.27; }
      else if (l.kind === "big") { ctx.font = `400 ${H * 0.42}px ${f.serif}`; ctx.fillText(l.text, W * 0.08, y); y += H * 0.46; }
      else { ctx.font = `500 ${H * 0.13}px ${f.sans}`; ctx.fillText(l.text, W * 0.08, y); y += H * 0.17; }
    }
  }, JSON.stringify(lines) + bg);
}

/** cylinder stretched between two points; grow() 0..1 (read every frame) extends it from `a` toward `b` */
export function Beam({ a, b, grow, radius = 0.025, mat }: { a: THREE.Vector3; b: THREE.Vector3; grow: () => number; radius?: number; mat: THREE.Material }) {
  const ref = useRef<THREE.Mesh>(null);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), [a, b]);
  const len = useMemo(() => a.distanceTo(b), [a, b]);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const g = Math.max(0.0001, grow());
    m.scale.set(1, g, 1);
    m.position.copy(a).lerp(b, g / 2);
  });
  return <mesh ref={ref} quaternion={q} material={mat}><cylinderGeometry args={[radius, radius, len, 12]} /></mesh>;
}
