"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { companies, profile, story, storyVideo } from "@/data/profile";
import { EASE, EASE_IN, DUR, stagger } from "@/lib/motion";
import FrameScrub from "./FrameScrub";
import { heroOrbRect } from "@/lib/heroOrb";

const Story3D = dynamic(() => import("./Story3D"), { ssr: false });

// Paper tag cards scattered near the object (like the reel's ORIGIN / ROAST cards).
const SPOTS = [[58, 20, -8], [86, 30, 6], [80, 74, -4]];

// The page opens here: chapter 0 is the hero, then one object transforms chapter by chapter.
// Layer order: headline (back) → 3D object → tags → copy (front).
export default function Story() {
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const mouse = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(0);
  // the hero's text waits for the intro to hand over; the CSS poster orb covers until the live 3D is ready
  const [revealed, setRevealed] = useState(false);
  const [live, setLive] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const last = story.length - 1;

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    // each finished shape holds for a moment before the next transformation starts
    const raw = v * last, k = Math.floor(raw), f = raw - k;
    progress.current = Math.min(last, k + (f < 0.22 ? 0 : f > 0.82 ? 1 : (f - 0.22) / 0.6));
    setActive(Math.min(last, Math.round(raw)));
  });

  useEffect(() => {
    type W = Window & { __sh3dReady?: boolean; __shRevealed?: boolean };
    const onReveal = () => setRevealed(true), onLive = () => setLive(true);
    window.addEventListener("sh-revealed", onReveal);
    window.addEventListener("sh-3d-ready", onLive);
    // flags may already be set if the events fired before this effect ran
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if ((window as W).__shRevealed) setRevealed(true);
    if ((window as W).__sh3dReady) setLive(true);
    return () => { window.removeEventListener("sh-revealed", onReveal); window.removeEventListener("sh-3d-ready", onLive); };
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => { mouse.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const jump = (i: number) => {
    const el = ref.current; if (!el) return;
    const top = el.offsetTop + ((el.offsetHeight - innerHeight) * i) / last;
    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <section ref={ref} id="work" aria-label="What I built" className="relative" style={{ height: `${story.length * 100}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* chapter rail, left edge */}
        <ol className="absolute left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:left-10 md:flex" aria-label="Chapters">
          {story.map((s, i) => (
            <li key={s.shape}>
              <button onClick={() => jump(i)} aria-label={`Chapter ${i}: ${s.headline}`} className="grid h-4 w-4 place-items-center">
                <motion.span className="block rounded-full bg-ink" initial={false}
                  animate={{ width: i === active ? 8 : 4, height: i === active ? 8 : 4, opacity: i === active ? 1 : 0.3 }} transition={{ duration: DUR.base, ease: EASE }} />
              </button>
            </li>
          ))}
        </ol>

        {/* layer 1: headline behind the object. Every chapter is mounted; only the active one is shown. */}
        <div className="pointer-events-none absolute inset-0 z-0 mx-auto grid max-w-[1440px] content-end px-5 pb-[44vh] md:content-center md:px-24 md:pb-0">
          {story.map((ch, i) => <Headline key={ch.shape} text={ch.headline} index={i} state={i === active ? (revealed ? 0 : 1) : i < active ? -1 : 1} />)}
        </div>

        {/* layer 2: the 3D object (opaque, so it truly covers the type) */}
        <div className="absolute inset-0 z-10">
          {!storyVideo && <PosterOrb hidden={live} />}
          {storyVideo ? <FrameScrub {...storyVideo} progress={progress} chapters={story.length} /> : <Story3D shapes={story.map((s) => s.shape)} progress={progress} mouse={mouse} />}
        </div>

        {/* layer 3: paper tag cards */}
        <div className="pointer-events-none absolute inset-0 z-20 hidden md:block">
          {story.map((ch, ci) => ch.tags.map((t, i) => {
            const on = ci === active && revealed;
            return (
              <motion.span key={`${ch.shape}-${t}`} aria-hidden={!on}
                className={`caps absolute px-4 py-2 text-[11px] shadow-[0_10px_30px_-12px_rgba(30,22,17,0.45)] ${i % 2 ? "bg-paper text-ink ring-1 ring-line" : "bg-ink text-paper"}`}
                style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` }}
                initial={false}
                animate={on ? { opacity: 1, y: 0, rotate: SPOTS[i][2], transition: { type: "spring", stiffness: 180, damping: 16, delay: 0.45 + i * 0.08 } } : { opacity: 0, y: 24, rotate: SPOTS[i][2] * 2, transition: { duration: 0.2, ease: EASE_IN } }}>
                {t}
              </motion.span>
            );
          }))}
        </div>

        {/* layer 4: copy (all chapters stacked in one grid cell, crossfaded) */}
        <div className="absolute inset-x-0 bottom-0 z-30 mx-auto grid max-w-[1440px] items-end gap-5 px-5 pb-7 md:grid-cols-[minmax(0,420px)_1fr_auto] md:gap-10 md:px-24 md:pb-10">
          <div className="grid">
            {story.map((ch, i) => (
              <Fade key={ch.shape} on={i === active && revealed} delay={0.12}>
                <p className="caps mb-3 text-[10px] text-gold">{i === 0 ? `${profile.name} · ${profile.now}` : ch.company}</p>
                <p className="line-clamp-4 text-[14px] leading-relaxed text-ink-2 md:line-clamp-none">{ch.body}</p>
                {i === 0 && (
                  <div className="mt-5 flex items-center gap-6">
                    <button onClick={() => jump(1)} tabIndex={active === 0 ? 0 : -1} className="caps h-10 rounded-full bg-ink px-6 text-[11px] text-paper transition-transform duration-300 hover:scale-[1.04] active:scale-95">See my work</button>
                    <a href={profile.resume} target="_blank" rel="noopener" tabIndex={active === 0 ? 0 : -1} className="caps link-u text-[11px]">Resume</a>
                  </div>
                )}
              </Fade>
            ))}
          </div>
          <div className="hidden md:block" />
          <div className="grid">
            {story.map((ch, i) => (
              <Fade key={ch.shape} on={i === active && revealed} delay={0.2}>
                {i === 0 ? (
                  <ul className="caps flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-mute md:max-w-[360px] md:justify-end md:text-right">
                    {companies.map((co) => <li key={co}>{co}</li>)}
                  </ul>
                ) : (
                  <ul className="flex gap-7">
                    {ch.metrics.map((m) => (
                      <li key={m.k}>
                        <div className="serif text-3xl leading-none text-ink md:text-5xl">{m.v}</div>
                        <div className="caps mt-2 text-[9px] text-mute">{m.k}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </Fade>
            ))}
          </div>
        </div>

        {active === 0 && (
          <motion.button onClick={() => jump(1)} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 1.2 } }}
            className="caps absolute bottom-10 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-2 text-[10px] text-mute md:flex">
            Scroll <motion.span animate={{ y: [0, 4, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>↓</motion.span>
          </motion.button>
        )}
      </div>
    </section>
  );
}

/** chapter headline: words rise in when active, leave upward when passed, wait below when upcoming */
function Headline({ text, index, state }: { text: string; index: number; state: -1 | 0 | 1 }) {
  const words = text.split(" ");
  const on = state === 0;
  return (
    <div className="col-start-1 row-start-1" aria-hidden={!on}>
      <motion.p className="serif mb-2 text-3xl text-ink-2 md:text-5xl" initial={false}
        animate={{ opacity: on ? 1 : 0, y: on ? 0 : 16 }} transition={{ duration: on ? DUR.slow : 0.2, ease: EASE }}>
        {index === 0 ? "\u00a0" : `${index}.`}
      </motion.p>
      <h2 className="serif max-w-[11ch] text-[19vw] uppercase leading-[0.84] tracking-[-0.015em] text-ink md:text-[11.5vw]">
        {words.map((w, i) => (
          <span key={i} className="mr-[0.16em] inline-block overflow-hidden align-top last:mr-0">
            <motion.span className="inline-block" initial={false}
              animate={{ y: on ? "0%" : state < 0 ? "-115%" : "115%" }}
              transition={on ? { duration: DUR.slow + 0.1, ease: EASE, delay: 0.12 + i * stagger(words.length, 0.32, 0.09) } : { duration: 0.32, ease: EASE_IN, delay: i * 0.03 }}>
              {w}
            </motion.span>
          </span>
        ))}
      </h2>
    </div>
  );
}

/** stacked crossfade cell */
function Fade({ on, delay, children }: { on: boolean; delay: number; children: React.ReactNode }) {
  return (
    <motion.div className={`col-start-1 row-start-1 ${on ? "" : "pointer-events-none"}`} aria-hidden={!on} initial={false}
      animate={on ? { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE, delay } } : { opacity: 0, y: 14, transition: { duration: 0.18 } }}>
      {children}
    </motion.div>
  );
}

/** still gold orb drawn in CSS exactly where the 3D orb renders; fades out once the live scene is on screen */
function PosterOrb({ hidden }: { hidden: boolean }) {
  const [r, setR] = useState<{ x: number; y: number; d: number } | null>(null);
  useEffect(() => {
    const f = () => setR(heroOrbRect(innerWidth, innerHeight));
    f(); addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  if (!r) return null;
  return (
    <motion.div aria-hidden className="pointer-events-none absolute rounded-full bg-[radial-gradient(circle_at_36%_30%,#fff3c8_0_4%,#e7c56f_14%,#c4952f_46%,#8a6216_80%,#5c3f0b_100%)] shadow-[inset_-18px_-26px_60px_rgba(60,35,5,0.4)]"
      style={{ left: r.x - r.d / 2, top: r.y - r.d / 2, width: r.d, height: r.d }}
      initial={false} animate={{ opacity: hidden ? 0 : 1 }} transition={{ duration: 0.6, ease: EASE }} />
  );
}
