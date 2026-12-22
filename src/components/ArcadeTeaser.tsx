"use client";
import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { games, img } from "@/data/games";
import { EASE, DUR } from "@/lib/motion";

const PICK = ["trust-issues", "honk-royale", "wobble-waiter"];
// closed fan → open fan as the section scrolls through the viewport
const FAN = [
  { x: [40, -30], r: [-4, -12], y: [30, 10] },
  { x: [0, 0], r: [0, 0], y: [0, -24] },
  { x: [-40, 30], r: [4, 12], y: [30, 10] },
];

function Card({ i, p }: { i: number; p: MotionValue<number> }) {
  const g = games.find((x) => x.slug === PICK[i])!;
  const f = FAN[i];
  const x = useTransform(p, [0, 1], f.x.map((v) => `${v}%`));
  const rotate = useTransform(p, [0, 1], f.r);
  const y = useTransform(p, [0, 1], f.y);
  return (
    <motion.div style={{ x, rotate, y, zIndex: i === 1 ? 3 : 1 }} className="relative w-[46%] shrink-0 first:-mr-[12%] last:-ml-[12%] md:w-[38%]">
      <Link href={`/games/${g.slug}`} className="group block rounded-[14px] bg-paper p-1.5 shadow-[0_30px_60px_-25px_rgba(30,22,17,0.55)] ring-1 ring-ink/10 md:p-2" aria-label={`Play ${g.title}`}>
        <span className="relative block aspect-video overflow-hidden rounded-[9px]">
          <Image src={img(g.card)} alt="" fill sizes="(min-width: 768px) 28vw, 46vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        </span>
        <span className="caps block px-1 pb-0.5 pt-2.5 text-[9px] text-ink-2">{g.title}</span>
      </Link>
    </motion.div>
  );
}

// Home page doorway into the games side project.
export default function ArcadeTeaser() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  return (
    <section ref={ref} id="side-project" aria-label="Side project: Honk Arcade" className="overflow-hidden bg-paper-2">
      <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-5 py-24 md:grid-cols-[1fr_1.1fr] md:px-24 md:py-36">
        <div>
          <p className="caps mb-8 flex items-center gap-3 text-[10px] text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-gold" />Side project · after hours</p>
          <motion.h2 initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: DUR.slow, ease: EASE }}
            className="serif text-[16vw] uppercase leading-[0.84] md:text-[7.4vw]">
            I also make<br /><span className="text-gold">games.</span>
          </motion.h2>
          <p className="mt-8 max-w-md text-[15px] leading-relaxed text-ink-2">
            Honk Arcade is my small games studio: {games.length} funny browser games, from a troll platformer where your dead bodies are the solution to a 3D tuk-tuk taxi city. Free, no download, works on your phone.
          </p>
          <Link href="/games" className="caps group mt-10 inline-flex h-12 items-center gap-3 rounded-full bg-ink pl-6 pr-2 text-[11px] text-paper transition-transform duration-300 hover:scale-[1.03] active:scale-95">
            Enter Honk Arcade
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gold text-ink transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5">→</span>
          </Link>
        </div>
        <div className="flex items-center justify-center py-6">
          {PICK.map((_, i) => <Card key={i} i={i} p={scrollYProgress} />)}
        </div>
      </div>
    </section>
  );
}
