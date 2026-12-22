"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { stats } from "@/data/profile";
import { EASE, DUR } from "@/lib/motion";

function Count({ to, run }: { to: number; run: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now(), dur = 1800; let id = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setN(Math.round((1 - Math.pow(1 - p, 4)) * to)); if (p < 1) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [run, to]);
  return <>{n.toLocaleString("en-IN")}</>;
}

export default function Numbers() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20% 0px" });
  return (
    <section aria-label="In numbers" className="bg-paper-2">
      <div ref={ref} className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-12 px-5 py-20 md:grid-cols-5 md:gap-x-0 md:px-24 md:py-28">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 40 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: DUR.slow, ease: EASE, delay: i * 0.08 }}
            className="md:border-l md:border-line md:px-6 lg:px-8 md:first:border-l-0 md:first:pl-0 md:last:pr-0">
            <div className="serif whitespace-nowrap text-6xl leading-none text-ink md:text-[clamp(2.75rem,4.4vw,4.5rem)]">{s.prefix}<Count to={s.value} run={inView} />{s.suffix}</div>
            <p className="caps mt-4 max-w-[22ch] text-[10px] leading-relaxed text-mute">{s.label}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
