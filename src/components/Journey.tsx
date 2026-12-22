"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { experience } from "@/data/profile";
import { EASE, DUR } from "@/lib/motion";

// Editorial index of roles. Hover previews, click opens the details (accordion).
export default function Journey() {
  const [open, setOpen] = useState(0);
  return (
    <section id="journey" className="mx-auto max-w-[1440px] px-5 py-24 md:px-24 md:py-36">
      <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
        <motion.h2 initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: DUR.slow, ease: EASE }}
          className="serif text-[16vw] uppercase leading-[0.84] md:text-[8vw]">
          Five teams.<br /><span className="text-gold">One habit.</span>
        </motion.h2>
        <p className="max-w-xs text-[14px] leading-relaxed text-ink-2">From telecom analytics to banking, the job stayed the same: make the system hold up in production.</p>
      </div>

      <ol className="border-t border-ink">
        {experience.map((r, i) => {
          const isOpen = open === i;
          return (
            <li key={r.company} className="border-b border-line">
              <button onClick={() => setOpen(isOpen ? -1 : i)} aria-expanded={isOpen}
                className="group grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 py-6 text-left md:grid-cols-[4rem_minmax(0,1.5fr)_minmax(0,1fr)_13rem] md:gap-8 md:py-8">
                <span className="caps text-[10px] text-mute">0{i + 1}</span>
                <span className="serif text-4xl uppercase leading-[0.9] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-3 md:text-5xl xl:text-6xl">
                  {r.company}
                </span>
                <span className="hidden text-[14px] text-ink-2 md:block">{r.title}</span>
                <span className="caps flex items-center justify-end gap-4 text-[10px] text-mute">
                  <span className="hidden sm:inline">{r.current && <span className="mr-2 text-gold">●</span>}{r.dates}</span>
                  <motion.span animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: DUR.base, ease: EASE }} className="text-lg text-ink">+</motion.span>
                </span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: DUR.slow, ease: EASE }} className="overflow-hidden">
                    <div className="grid gap-6 pb-10 md:grid-cols-[4rem_minmax(0,1.5fr)_minmax(0,1fr)_13rem] md:gap-8">
                      <span />
                      <ul className="space-y-3 text-[15px] leading-relaxed text-ink-2">
                        <li className="caps text-[10px] text-mute md:hidden">{r.title} · {r.dates}</li>
                        {r.points.map((p) => <li key={p} className="flex gap-3"><span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-gold" />{p}</li>)}
                      </ul>
                      <ul className="flex flex-wrap content-start gap-2 md:col-span-2">
                        <li className="caps w-full text-[10px] text-mute">{r.place}</li>
                        {r.stack.map((t) => <li key={t} className="caps border border-line px-3 py-1.5 text-[10px] text-ink-2">{t}</li>)}
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
