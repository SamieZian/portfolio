"use client";
import { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";

const TEXT = "I care about the parts that never make the demo. Retries, idempotency, backpressure, and a pager that stays quiet at 3am.";
const HOT = new Set(["Retries,", "idempotency,", "backpressure,", "3am."]);

function W({ w, i, n, p }: { w: string; i: number; n: number; p: MotionValue<number> }) {
  const start = i / n, end = start + 1.5 / n;
  const opacity = useTransform(p, [start, end], [0.16, 1]);
  const y = useTransform(p, [start, end], [10, 0]);
  return <motion.span style={{ opacity, y }} className={`mr-[0.22em] inline-block ${HOT.has(w) ? "text-gold" : ""}`}>{w}</motion.span>;
}

// Words ink in one by one as they cross the reading line.
export default function Tagline() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const words = TEXT.split(" ");
  return (
    <section aria-label="How I work" className="bg-ink text-paper">
      <div className="mx-auto max-w-[1440px] px-5 py-32 md:px-24 md:py-48">
        <p className="caps mb-10 text-[10px] text-gold">How I work</p>
        <p ref={ref} className="serif max-w-6xl text-5xl leading-[1.02] md:text-8xl">
          {words.map((w, i) => <W key={i} w={w} i={i} n={words.length} p={scrollYProgress} />)}
        </p>
      </div>
    </section>
  );
}
