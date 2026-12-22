"use client";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FILTERS, games, img } from "@/data/games";
import { EASE, DUR, stagger } from "@/lib/motion";

// subtle 3D tilt that follows the pointer (desktop hover only)
function tilt(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-6px)`;
}
const untilt = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; };

export default function ArcadeLibrary() {
  const [f, setF] = useState("all");
  const list = games.filter((g) => f === "all" || g.filters.includes(f));

  return (
    <section id="games" className="mx-auto max-w-[1440px] scroll-mt-20 px-5 py-24 md:px-24 md:py-36">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
        <motion.h2 initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: DUR.slow, ease: EASE }}
          className="serif text-[16vw] uppercase leading-[0.84] md:text-[8vw]">
          Pick your<br /><span className="text-gold">chaos.</span>
        </motion.h2>
        <div className="max-w-xl">
          <p className="mb-6 text-[14px] leading-relaxed text-ink-2">Every game runs in your browser. Progress saves on this device. Nothing to install, no account.</p>
          <ul className="flex flex-wrap gap-2" aria-label="Filter games">
            {FILTERS.map((c) => (
              <li key={c.id}>
                <button onClick={() => setF(c.id)} aria-pressed={f === c.id}
                  className={`caps relative h-9 rounded-full border px-4 text-[10px] transition-colors duration-300 ${f === c.id ? "border-ink text-paper" : "border-ink/20 text-ink-2 hover:border-ink"}`}>
                  {f === c.id && <motion.span layoutId="chip" className="absolute inset-0 -z-0 rounded-full bg-ink" transition={{ duration: DUR.base, ease: EASE }} />}
                  <span className="relative">{c.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <motion.ul layout className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map((g, i) => (
            <motion.li key={g.slug} layout initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-10% 0px" }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: DUR.quick } }}
              transition={{ duration: DUR.slow, ease: EASE, delay: (i % 3) * stagger(3) }}>
              <Link href={`/games/${g.slug}`} onPointerMove={tilt} onPointerLeave={untilt}
                className="group block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform">
                <div className="relative aspect-video overflow-hidden rounded-[14px] bg-paper-2 ring-1 ring-ink/10 shadow-[0_24px_50px_-30px_rgba(30,22,17,0.6)]">
                  <Image src={img(g.card)} alt={g.title} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]" />
                  {g.badge && <span className="caps absolute left-3 top-3 rounded-full bg-paper/90 px-3 py-1.5 text-[9px] text-ink backdrop-blur">{g.badge}</span>}
                  <span className="absolute bottom-3 right-3 grid h-11 w-11 translate-y-2 scale-90 place-items-center rounded-full bg-gold text-ink opacity-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100">▶</span>
                </div>
                <div className="mt-5 flex items-baseline gap-4">
                  <span className="caps text-[10px] text-mute">0{games.indexOf(g) + 1}</span>
                  <h3 className="serif text-4xl uppercase leading-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-2">{g.title}</h3>
                  <span aria-hidden className="ml-auto h-2 w-2 shrink-0 rounded-full" style={{ background: g.color }} />
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-ink-2">{g.blurb}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {g.tags.map((t) => <li key={t} className="caps border border-line px-2.5 py-1 text-[9px] text-ink-2">{t}</li>)}
                </ul>
              </Link>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </section>
  );
}
