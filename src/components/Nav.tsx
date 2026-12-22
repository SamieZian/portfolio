"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { EASE, EASE_IN, stagger } from "@/lib/motion";
import { profile } from "@/data/profile";
import { scrollToId } from "./SmoothScroll";

const LINKS = [
  { id: "work", label: "Work" },
  { id: "journey", label: "Journey" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

// Editorial masthead: serif slash wordmark, small caps links, dark pill. Hides on scroll down.
export default function Nav() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");

  useMotionValueEvent(scrollY, "change", (v) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(v > prev && v > 400 && !open);
    setSolid(v > 40);
  });

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-45% 0px -50% 0px" });
    LINKS.forEach((l) => { const el = document.getElementById(l.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);

  const go = (id: string) => { setOpen(false); document.documentElement.style.overflow = ""; setTimeout(() => scrollToId(id), open ? 350 : 0); };

  return (
    <>
      <motion.header className="fixed inset-x-0 top-0 z-[65]" animate={{ y: hidden ? -90 : 0 }} transition={{ duration: 0.5, ease: EASE }}>
        <div className={`transition-colors duration-500 ${solid ? "bg-paper/80 backdrop-blur-md" : "bg-transparent"}`}>
          <nav className="mx-auto grid max-w-[1440px] grid-cols-[1fr_auto] items-center px-5 py-4 md:grid-cols-[1fr_auto_1fr] md:px-10 md:py-5">
            <button onClick={() => go("work")} className="serif w-fit text-[24px] leading-none tracking-[-0.01em] text-ink transition-opacity duration-300 hover:opacity-70 md:text-[28px]" aria-label="Sampat Hake, back to top">
              Sampat Hake
            </button>
            <ul className="hidden items-center gap-9 md:flex">
              {LINKS.map((l) => (
                <li key={l.id}>
                  <button onClick={() => go(l.id)} aria-current={active === l.id ? "true" : undefined}
                    className="caps relative text-[11px] text-ink-2 transition-colors duration-300 hover:text-ink">
                    {l.label}
                    {active === l.id && <motion.span layoutId="nav-u" className="absolute -bottom-1.5 left-0 right-0 h-px bg-ink" transition={{ duration: 0.5, ease: EASE }} />}
                  </button>
                </li>
              ))}
              <li>
                <Link href="/games" className="caps relative text-[11px] text-ink-2 transition-colors duration-300 hover:text-ink">
                  Games<span aria-hidden className="absolute -right-3 top-0.5 h-1.5 w-1.5 rounded-full bg-gold" />
                </Link>
              </li>
              <li>
                <Link href="/blog" className="caps text-[11px] text-ink-2 transition-colors duration-300 hover:text-ink">Blog</Link>
              </li>
            </ul>
            <div className="flex items-center justify-end gap-6">
              <a href={profile.resume} target="_blank" rel="noopener" className="caps link-u hidden text-[11px] text-ink-2 hover:text-ink sm:inline">Resume</a>
              <button onClick={() => go("contact")} className="caps hidden h-9 rounded-full bg-ink px-5 text-[11px] text-paper transition-transform duration-300 hover:scale-[1.04] active:scale-95 md:block">Let&apos;s talk</button>
              <button className="relative h-10 w-10 md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
                onClick={() => { setOpen(!open); document.documentElement.style.overflow = !open ? "hidden" : ""; }}>
                <motion.span className="absolute left-2 right-2 h-px bg-ink" animate={open ? { rotate: 45, y: 0 } : { rotate: 0, y: -4 }} transition={{ duration: 0.45, ease: EASE }} />
                <motion.span className="absolute left-2 right-2 h-px bg-ink" animate={open ? { rotate: -45, y: 0 } : { rotate: 0, y: 4 }} transition={{ duration: 0.45, ease: EASE }} />
              </button>
            </div>
          </nav>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[64] flex flex-col justify-between bg-paper px-6 pb-10 pt-28 md:hidden"
            initial={{ clipPath: "inset(0 0 100% 0)" }} animate={{ clipPath: "inset(0 0 0% 0)", transition: { duration: 0.6, ease: EASE } }}
            exit={{ clipPath: "inset(0 0 100% 0)", transition: { duration: 0.4, ease: EASE_IN } }}>
            <ul className="space-y-1">
              {LINKS.map((l, i) => (
                <li key={l.id} className="overflow-hidden">
                  <motion.button onClick={() => go(l.id)} className="serif flex w-full items-baseline gap-4 text-6xl uppercase"
                    initial={{ y: "100%" }} animate={{ y: 0, transition: { duration: 0.6, ease: EASE, delay: 0.15 + i * stagger(LINKS.length, 0.4, 0.06) } }}>
                    <span className="caps text-[11px] text-gold">0{i + 1}</span>{l.label}
                  </motion.button>
                </li>
              ))}
              <li className="overflow-hidden">
                <motion.div initial={{ y: "100%" }} animate={{ y: 0, transition: { duration: 0.6, ease: EASE, delay: 0.15 + LINKS.length * stagger(LINKS.length, 0.4, 0.06) } }}>
                  <Link href="/games" onClick={() => { setOpen(false); document.documentElement.style.overflow = ""; }} className="serif flex w-full items-baseline gap-4 text-6xl uppercase">
                    <span className="caps text-[11px] text-gold">0{LINKS.length + 1}</span>Games
                  </Link>
                  <Link href="/blog" onClick={() => { setOpen(false); document.documentElement.style.overflow = ""; }} className="serif flex w-full items-baseline gap-4 text-6xl uppercase">
                    <span className="caps text-[11px] text-gold">0{LINKS.length + 2}</span>Blog
                  </Link>
                </motion.div>
              </li>
            </ul>
            <a href={profile.resume} target="_blank" rel="noopener" className="caps link-u w-fit text-xs">Download resume</a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
