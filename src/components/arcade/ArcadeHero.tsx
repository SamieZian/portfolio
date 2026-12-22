"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { featured, games, img } from "@/data/games";
import { EASE, DUR, stagger } from "@/lib/motion";

// Stack positions: 0 is the front card, the rest fan up and to the right behind it.
const POS = [
  { x: "0%", y: "0%", rotate: -3, scale: 1 },
  { x: "8%", y: "-6%", rotate: 4, scale: 0.93 },
  { x: "15%", y: "-11%", rotate: 9, scale: 0.86 },
  { x: "21%", y: "-15%", rotate: 13, scale: 0.8 },
];
const HOLD = 4200;

function Rise({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span className="block" initial={{ y: "105%" }} animate={{ y: 0 }} transition={{ duration: DUR.slow, ease: EASE, delay }}>{children}</motion.span>
    </span>
  );
}

export default function ArcadeHero() {
  const n = featured.length;
  const [cur, setCur] = useState(0);
  const [leaving, setLeaving] = useState(-1);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const go = (next: number) => {
    setLeaving(cur);
    setCur(((next % n) + n) % n);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLeaving(-1), 700);
  };

  // auto-advance; re-armed after every change so a manual click restarts the clock
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => {
      setLeaving(cur);
      setCur((cur + 1) % n);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setLeaving(-1), 700);
    }, HOLD);
    return () => clearTimeout(id);
  }, [cur, paused, n]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // pointer parallax on the deck
  const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 120, damping: 18 });

  const g = featured[cur];

  return (
    <section aria-label="Honk Arcade" className="relative mx-auto overflow-x-clip grid max-w-[1440px] items-center gap-14 px-5 pb-20 pt-32 md:min-h-[100svh] md:grid-cols-[1.05fr_1fr] md:gap-10 md:px-24 md:pb-24 md:pt-28">
      <div className="relative z-10">
        <motion.p className="caps mb-8 flex items-center gap-3 text-[10px] text-ink-2" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.base, ease: EASE }}>
          <span className="h-1.5 w-1.5 rounded-full bg-gold" /> {games.length} games · Free · No download
        </motion.p>
        <h1 className="serif text-[19vw] uppercase leading-[0.84] tracking-[-0.01em] md:text-[6.4vw] xl:text-[7.4vw] 2xl:text-[7.8rem]">
          <Rise delay={0.05}>Small games.</Rise>
          <Rise delay={0.15}><span className="text-gold">Big chaos.</span></Rise>
        </h1>
        <motion.p className="mt-8 max-w-md text-[16px] leading-relaxed text-ink-2" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.slow, ease: EASE, delay: 0.3 }}>
          Rage platformers, bumper car battles, sneezing sumo and wobbly waiters. Funny browser games I build after work. One click to play, alone or with a friend on the same keyboard.
        </motion.p>
        <motion.div className="mt-10 flex flex-wrap items-center gap-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.slow, ease: EASE, delay: 0.4 }}>
          <Link href={`/games/${g.slug}`} className="caps group flex h-12 items-center gap-3 rounded-full bg-ink pl-6 pr-2 text-[11px] text-paper transition-transform duration-300 hover:scale-[1.03] active:scale-95">
            Play {g.title}
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gold text-ink transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5">▶</span>
          </Link>
          <a href="#games" className="caps link-u text-[11px] text-ink-2 hover:text-ink">All {games.length} games</a>
        </motion.div>
        <motion.ul className="mt-14 flex gap-10 border-t border-line pt-6" initial="h" animate="s"
          variants={{ s: { transition: { staggerChildren: stagger(3), delayChildren: 0.5 } } }}>
          {[[String(games.length), "games"], ["0", "downloads"], ["2P", "party modes"]].map(([b, s]) => (
            <motion.li key={s} variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE } } }}>
              <span className="serif block text-5xl leading-none">{b}</span>
              <span className="caps mt-2 block text-[10px] text-mute">{s}</span>
            </motion.li>
          ))}
        </motion.ul>
      </div>

      {/* the deck */}
      <div className="relative" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5); }}
        onPointerLeave={() => { mx.set(0); my.set(0); }} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {/* ambient: the gold sun behind the stack, a nod to the orb on the home page */}
        <motion.div aria-hidden className="absolute left-[12%] top-[2%] aspect-square w-[70%] rounded-full"
          style={{ background: "radial-gradient(circle at 35% 30%, #f3dba5, #d6b06a 38%, #b8893b 70%, #8a6326)" }}
          initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [1, 1.04, 1], opacity: 0.9 }}
          transition={{ scale: { duration: 7, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: DUR.slow, ease: EASE } }} />
        <motion.div className="relative mx-auto mt-[12%] w-[86%] [perspective:1200px]" style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}>
          <div className="relative aspect-[16/10]">
            {featured.map((f, i) => {
              const pos = (i - cur + n) % n;
              const p = POS[pos] ?? POS[POS.length - 1];
              const isLeaving = i === leaving;
              return (
                <motion.div key={f.slug} className="absolute inset-0"
                  style={{ zIndex: isLeaving ? 10 : n - pos }}
                  initial={{ opacity: 0, y: 80, rotate: p.rotate }}
                  animate={isLeaving
                    ? { x: ["0%", "-48%", p.x], y: ["0%", "10%", p.y], rotate: [-3, -16, p.rotate], scale: [1, 0.96, p.scale], opacity: 1 }
                    : { ...p, opacity: 1 }}
                  transition={isLeaving ? { duration: 0.7, ease: EASE, times: [0, 0.45, 1] } : { duration: DUR.slow, ease: EASE, delay: 0.2 + pos * 0.06 }}>
                  <Link href={`/games/${f.slug}`} tabIndex={pos === 0 ? 0 : -1} aria-hidden={pos !== 0}
                    className="block h-full w-full overflow-hidden rounded-[14px] bg-paper p-2 shadow-[0_30px_60px_-25px_rgba(30,22,17,0.55)] ring-1 ring-ink/10">
                    <span className="relative block h-full w-full overflow-hidden rounded-[8px]">
                      <Image src={img(f.hero)} alt={`${f.title} gameplay`} fill sizes="(min-width: 768px) 40vw, 86vw" className="object-cover" priority={i === 0} />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
        {/* caption follows the front card */}
        <div className="relative mx-auto mt-10 flex w-[86%] items-end justify-between gap-6">
          <div className="min-h-[5.5rem]">
            <motion.p key={g.slug + "b"} className="caps text-[10px] text-gold" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.base, ease: EASE }}>{g.featBadge}</motion.p>
            <div className="overflow-hidden">
              <motion.p key={g.slug} className="serif text-4xl uppercase leading-none md:text-5xl" initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: DUR.slow, ease: EASE }}>{g.title}</motion.p>
            </div>
            <motion.p key={g.slug + "l"} className="mt-2 text-[14px] text-ink-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.base, ease: EASE, delay: 0.1 }}>{g.featLine}</motion.p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={() => go(cur - 1)} aria-label="Previous game" className="grid h-10 w-10 place-items-center rounded-full border border-ink/25 transition-colors hover:bg-ink hover:text-paper">←</button>
            <button onClick={() => go(cur + 1)} aria-label="Next game" className="grid h-10 w-10 place-items-center rounded-full border border-ink/25 transition-colors hover:bg-ink hover:text-paper">→</button>
          </div>
        </div>
      </div>
    </section>
  );
}
