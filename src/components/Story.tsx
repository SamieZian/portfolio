"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { story, storyVideo } from "@/data/profile";
import { EASE, EASE_IN, DUR, stagger } from "@/lib/motion";
import FrameScrub from "./FrameScrub";

const StoryScene = dynamic(() => import("./StoryScene"), { ssr: false });

// Tag chips float around the object, placed on a loose ring.
const SPOTS = [[12, 22], [74, 18], [84, 52], [70, 80], [18, 74], [8, 48]];

export default function Story() {
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const mouse = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const last = story.length - 1;

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    // hold each finished shape a moment: map scroll to chapters with a flat "rest" at every integer
    const raw = v * last;
    const k = Math.floor(raw), f = raw - k;
    const held = f < 0.2 ? 0 : f > 0.85 ? 1 : (f - 0.2) / 0.65;
    progress.current = Math.min(last, k + held);
    setActive(Math.min(last, Math.round(raw)));
  });

  useEffect(() => {
    const move = (e: PointerEvent) => { mouse.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const c = story[active];
  const words = c.headline.split(" ");

  return (
    <section ref={ref} id="systems" aria-label="What I built" className="relative" style={{ height: `${story.length * 100}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* chapter rail */}
        <div className="absolute inset-x-0 top-0 z-30 mx-auto flex max-w-[1400px] items-center justify-between px-4 pt-24 md:px-8 md:pt-28">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-fog"><span className="text-acid">02</span> / What I built</p>
          <ol className="flex items-center gap-1.5" aria-label="Chapters">
            {story.map((s, i) => (
              <li key={s.shape}>
                <motion.span className="block h-1.5 rounded-full" initial={false}
                  animate={{ width: i === active ? 28 : 6, backgroundColor: i <= active ? "#c8ff2e" : "#333333" }}
                  transition={{ duration: DUR.base, ease: EASE }} />
              </li>
            ))}
          </ol>
        </div>

        {/* layer 1: giant headline BEHIND the object */}
        <div className="pointer-events-none absolute inset-0 z-0 flex items-start justify-center px-4 pt-[30vh] md:items-center md:pt-0">
          <AnimatePresence mode="wait">
            <motion.h3 key={c.headline} className="text-center text-[15vw] font-semibold uppercase leading-[0.82] tracking-[-0.06em] text-bone/[0.16] [-webkit-text-stroke:1px_rgba(242,242,238,0.22)] md:text-[10.5vw]">
              {words.map((w, i) => (
                <span key={i} className="mr-[0.18em] inline-block overflow-hidden pb-[0.04em] align-top last:mr-0">
                  <motion.span className="inline-block"
                    initial={{ y: "105%" }} animate={{ y: "0%", transition: { duration: DUR.slow, ease: EASE, delay: i * stagger(words.length, 0.3, 0.08) } }}
                    exit={{ y: "-105%", transition: { duration: 0.3, ease: EASE_IN, delay: i * 0.03 } }}>
                    {w}
                  </motion.span>
                </span>
              ))}
            </motion.h3>
          </AnimatePresence>
        </div>

        {/* layer 2: the object, in front of the headline */}
        <div className="absolute inset-0 z-10" data-cursor="Scroll">
          {storyVideo ? <FrameScrub {...storyVideo} progress={progress} chapters={story.length} /> : <StoryScene shapes={story.map((s) => s.shape)} progress={progress} mouse={mouse} />}
        </div>

        {/* layer 3: floating tags around the object */}
        <div className="pointer-events-none absolute inset-0 z-20 hidden md:block">
          <AnimatePresence>
            {c.tags.map((t, i) => (
              <motion.span key={`${c.shape}-${t}`} className="absolute rounded-full border border-acid/40 bg-ink/70 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-acid backdrop-blur"
                style={{ left: `${SPOTS[i % SPOTS.length][0]}%`, top: `${SPOTS[i % SPOTS.length][1]}%` }}
                initial={{ opacity: 0, y: 14, rotate: -6, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, rotate: i % 2 ? 3 : -3, scale: 1, transition: { type: "spring", stiffness: 260, damping: 18, delay: 0.35 + i * 0.06 } }}
                exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2, ease: EASE_IN } }}>
                {t}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>

        {/* layer 4: chapter copy, bottom */}
        <div className="absolute inset-x-0 bottom-0 z-30 mx-auto grid max-w-[1400px] items-end gap-6 px-4 pb-8 md:grid-cols-[auto_1fr_auto] md:gap-10 md:px-8 md:pb-10">
          <AnimatePresence mode="wait">
            <motion.div key={`n-${active}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE } }} exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
              className="hidden font-mono text-6xl font-medium leading-none text-acid md:block md:text-8xl">
              {active === 0 ? "00" : String(active).padStart(2, "0")}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div key={`b-${active}`} className="max-w-xl"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE, delay: 0.1 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
              <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-acid"><span className="md:hidden">{String(active).padStart(2, "0")} · </span>{c.company ?? "Start here"}</p>
              <p className="line-clamp-3 text-sm leading-relaxed text-bone/75 md:line-clamp-none md:text-base">{c.body}</p>
            </motion.div>
          </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.ul key={`m-${active}`} className="flex gap-6"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE, delay: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
              {c.metrics.map((m) => (
                <li key={m.k}>
                  <div className="font-mono text-xl font-medium text-bone md:text-3xl">{m.v}</div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-fog">{m.k}</div>
                </li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
