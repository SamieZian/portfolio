"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE, EASE_IN } from "@/lib/motion";
import { heroOrbRect } from "@/lib/heroOrb";

// First visit intro: a gold orb fills up with real loading progress, then grows and flies into the
// exact spot of the live 3D orb while the paper lifts. Never waits longer than MAX_MS.
// Repeat visits (same session) and reduced motion skip it.
const MIN_MS = 1300, MAX_MS = 3200;
type W = Window & { __sh3dReady?: boolean; __shRevealed?: boolean };

function reveal() {
  (window as W).__shRevealed = true;
  window.dispatchEvent(new Event("sh-revealed"));
}

export default function Intro() {
  const [show, setShow] = useState(true);
  const [instant, setInstant] = useState(false); // skipped intros leave without a fade
  const [p, setP] = useState(0);
  const [fly, setFly] = useState<{ x: number; y: number; scale: number } | null>(null);
  const target = useRef(0.08);
  const orbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // skip for repeat visits, reduced motion, and pages opened in a background tab (nobody would see it)
    if (reduced || sessionStorage.getItem("sh-intro") || document.visibilityState === "hidden") {
      // reads browser-only state after mount; doing it during render would break SSR hydration
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInstant(true); setShow(false); reveal(); return;
    }
    document.documentElement.style.overflow = "hidden";
    const t0 = performance.now();
    let id = 0, cur = 0, done = false;
    const bump = (v: number) => { target.current = Math.max(target.current, v); };
    document.fonts?.ready.then(() => bump(0.3));
    const onChunk = () => bump(0.7);
    const onReady = () => bump(1);
    window.addEventListener("sh-3d-chunk", onChunk);
    window.addEventListener("sh-3d-ready", onReady);
    if ((window as W).__sh3dReady) bump(1);
    const finishNow = () => {
      if (document.visibilityState !== "hidden") return;
      cancelAnimationFrame(id); sessionStorage.setItem("sh-intro", "1");
      document.documentElement.style.overflow = ""; setInstant(true); setShow(false); reveal();
    };
    document.addEventListener("visibilitychange", finishNow);

    const tick = (t: number) => {
      const el = t - t0;
      // slow creep so the bar never looks frozen, plus the hard timeout
      bump(Math.min(0.92, 0.08 + el / 4000));
      if (el > MAX_MS) bump(1);
      cur += (target.current - cur) * 0.08;
      if (target.current >= 1 && el > MIN_MS && cur > 0.985) cur = 1;
      setP(cur);
      if (cur >= 1 && !done) {
        done = true;
        // fly the orb into the live 3D orb's place
        const r = orbRef.current?.getBoundingClientRect();
        const h = heroOrbRect(innerWidth, innerHeight);
        if (r) setFly({ x: h.x - (r.left + r.width / 2), y: h.y - (r.top + r.height / 2), scale: h.d / r.width });
        setTimeout(() => {
          sessionStorage.setItem("sh-intro", "1");
          document.documentElement.style.overflow = "";
          setShow(false); reveal();
        }, 900);
        return;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("sh-3d-chunk", onChunk);
      window.removeEventListener("sh-3d-ready", onReady);
      document.removeEventListener("visibilitychange", finishNow);
      document.documentElement.style.overflow = "";
    };
  }, []);

  const pct = Math.round(p * 100);
  return (
    <AnimatePresence>
      {show && (
        <motion.div key="intro" data-intro className="fixed inset-0 z-[90] grid place-items-center bg-paper"
          exit={{ opacity: 0, transition: { duration: instant ? 0 : 0.45, ease: EASE_IN } }} aria-live="polite" aria-label={`Loading ${pct}%`}>
          <div className="flex flex-col items-center">
            {/* the orb: a glass outline that fills with liquid gold */}
            <motion.div ref={orbRef} className="relative h-28 w-28 md:h-36 md:w-36"
              animate={fly ? { x: fly.x, y: fly.y, scale: fly.scale } : { x: 0, y: 0, scale: 1 }}
              transition={{ duration: 0.85, ease: EASE }}>
              <div className="absolute inset-0 rounded-full ring-1 ring-ink/15" />
              <div className="absolute inset-0 overflow-hidden rounded-full">
                <div className="absolute inset-x-0 bottom-0 transition-[height] duration-100" style={{ height: `${pct}%` }}>
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_36%_30%,#fff3c8_0_4%,#e7c56f_14%,#c4952f_46%,#8a6216_80%,#5c3f0b_100%)] [background-size:100%_var(--orb)] [background-position:bottom]"
                    style={{ ["--orb" as string]: `${(100 / Math.max(p, 0.01)).toFixed(1)}%` }} />
                  {/* meniscus: a soft lighter ellipse riding the fill line */}
                  <motion.div className="absolute -top-1.5 left-[-10%] h-3 w-[120%] rounded-[50%] bg-[#f0d98f]/80"
                    animate={{ x: ["-4%", "4%", "-4%"] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }} />
                </div>
              </div>
              <div className="pointer-events-none absolute left-[22%] top-[16%] h-[18%] w-[18%] rounded-full bg-white/50 blur-[2px]" />
            </motion.div>
            <motion.div animate={{ opacity: fly ? 0 : 1, y: fly ? 10 : 0 }} transition={{ duration: 0.3 }} className="mt-10 text-center">
              <p className="serif text-4xl text-ink md:text-5xl">Sampat Hake</p>
              <p className="caps mt-3 text-[10px] text-mute">Backend &amp; AI engineer</p>
              <p className="caps mt-6 text-[10px] tabular-nums text-gold">{String(pct).padStart(3, "0")}%</p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
