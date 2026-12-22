"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { games, SAVE_KEYS, TROPHIES } from "@/data/games";
import { EASE, DUR, stagger } from "@/lib/motion";

// Running strip of game names, ambient layer between hero and library.
export function Marquee() {
  const row = games.map((g) => g.title);
  return (
    <div aria-hidden className="overflow-hidden border-y border-ink py-5">
      <div className="arcade-marquee flex w-max">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center">
            {row.map((t) => (
              <span key={t + k} className="serif flex items-center gap-10 pr-10 text-5xl uppercase leading-none md:text-7xl">
                {t}<span className="text-2xl text-gold md:text-3xl">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// Reads each game's own save from this browser.
export function Trophies() {
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => {
    const out: Record<string, string> = {};
    for (const t of TROPHIES) {
      try { const s = JSON.parse(localStorage.getItem(SAVE_KEYS[t.slug]) || "null"); if (s) out[t.slug] = t.read(s); } catch {}
    }
    // mount-only read of browser storage
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVals(out);
  }, []);

  return (
    <section id="trophies" aria-label="Your trophy shelf" className="bg-ink text-paper">
      <div className="mx-auto max-w-[1440px] px-5 py-28 md:px-24 md:py-40">
        <div className="mb-16 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="caps mb-8 text-[10px] text-gold">Saved on this device</p>
            <h2 className="serif text-[15vw] uppercase leading-[0.84] md:text-[7vw]">Your trophy<br /><span className="text-gold-2">shelf.</span></h2>
          </div>
          <p className="max-w-xs text-[14px] leading-relaxed text-paper/60">Nothing leaves your browser. Play more and these fill up.</p>
        </div>
        <motion.ul className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 lg:grid-cols-6" initial="h" whileInView="s" viewport={{ once: true, margin: "-15% 0px" }}
          variants={{ s: { transition: { staggerChildren: stagger(TROPHIES.length) } } }}>
          {TROPHIES.map((t) => {
            const g = games.find((x) => x.slug === t.slug)!;
            return (
              <motion.li key={t.slug} variants={{ h: { opacity: 0, y: 30 }, s: { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE } } }}
                className="border-t border-paper/20 pt-5">
                <span aria-hidden className="mb-5 block h-2 w-2 rounded-full" style={{ background: g.color }} />
                <span className="serif block text-6xl leading-none">{vals[t.slug] ?? (t.slug === "honk-city" ? "$0" : "0")}</span>
                <Link href={`/games/${t.slug}`} className="caps link-u mt-4 inline-block text-[10px] leading-relaxed text-paper/60 hover:text-paper">{t.label}</Link>
              </motion.li>
            );
          })}
        </motion.ul>
      </div>
    </section>
  );
}

const PILLARS = [
  ["One click to play", "No download, no account, no waiting. Pages load in seconds."],
  ["Party on one keyboard", "Grab a friend: Sneeze Sumo has a 2 player mode on the same PC."],
  ["Made to make you laugh", "Every game is built around a funny idea, not just a high score."],
  ["PC and phone", "Touch controls on phones and tablets, keyboard and mouse on PC."],
];

export function Pillars() {
  return (
    <section aria-label="How the games work" className="bg-paper-2">
      <motion.ul className="mx-auto grid max-w-[1440px] gap-12 px-5 py-20 sm:grid-cols-2 md:px-24 md:py-28 lg:grid-cols-4 lg:gap-0" initial="h" whileInView="s" viewport={{ once: true, margin: "-15% 0px" }}
        variants={{ s: { transition: { staggerChildren: stagger(4) } } }}>
        {PILLARS.map(([h, p], i) => (
          <motion.li key={h} variants={{ h: { opacity: 0, y: 30 }, s: { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE } } }}
            className="lg:border-l lg:border-line lg:px-8 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0">
            <span className="caps text-[10px] text-gold">0{i + 1}</span>
            <h3 className="serif mt-4 text-4xl uppercase leading-none">{h}</h3>
            <p className="mt-4 max-w-[30ch] text-[14px] leading-relaxed text-ink-2">{p}</p>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}
