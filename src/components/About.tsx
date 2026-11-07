"use client";
import { useRef } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "framer-motion";
import { education, profile, skills } from "@/data/profile";
import { EASE, DUR } from "@/lib/motion";

const reveal = { initial: { opacity: 0, y: 40 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-15%" } };
const TAGS = [...skills["AI / LLM"].slice(0, 4), ...skills.Languages.slice(0, 2), "FastAPI", "Redis", "Kafka", "AWS", "GCP", "Postgres"];

export default function About() {
  const ref = useRef<HTMLElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["-7%", "7%"]);

  return (
    <section ref={ref} id="about" className="mx-auto max-w-[1440px] px-5 py-24 md:px-24 md:py-36">
      <div className="grid gap-14 md:grid-cols-[5fr_7fr] md:gap-24">
        {/* arched portrait */}
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: "-10%" }} className="relative mx-auto w-full max-w-sm md:mx-0">
          <motion.div variants={{ hidden: { clipPath: "inset(100% 0 0 0 round 999px 999px 0 0)" }, show: { clipPath: "inset(0% 0 0 0 round 999px 999px 0 0)", transition: { duration: 1.3, ease: EASE } } }}
            className="relative aspect-[3/4] overflow-hidden rounded-t-full bg-paper-3">
            <motion.div style={{ y: imgY }} className="absolute inset-[-8%]">
              <Image src="/profile.jpg" alt="Portrait of Sampat Hake" fill sizes="(min-width: 768px) 560px, 100vw" quality={90} className="object-cover object-[50%_30%] contrast-[1.05] sepia-[0.35] saturate-[0.8]" />
            </motion.div>
          </motion.div>
          <p className="caps mt-4 flex justify-between text-[10px] text-mute"><span>{profile.name}</span><span>{profile.location}</span></p>
        </motion.div>

        <div>
          <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="caps mb-6 text-[10px] text-gold">About</motion.p>
          <motion.h2 {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="serif text-6xl uppercase leading-[0.86] md:text-8xl">
            Production first.<br /><span className="text-mute">Clever prompts second.</span>
          </motion.h2>
          <div className="mt-10 grid gap-6 text-[16px] leading-relaxed text-ink-2 md:grid-cols-2">
            <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE, delay: 0.08 }}>
              <span className="serif float-left mr-2 mt-1 text-7xl leading-[0.7] text-gold">I</span>&apos;m a backend engineer in Bangalore. Today I work on lending at Kotak Mahindra Bank, where a loan moves from application to disbursement and every step has to be correct and auditable.
            </motion.p>
            <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE, delay: 0.16 }}>
              Before that I was the founding engineer at Clientell AI, building the platform that lets AI agents work inside a company&apos;s own tools. Earlier: ERP sync, event pipelines and serverless at scale. So I treat LLM systems as production systems.
            </motion.p>
          </div>

          {/* the tag table: cards can be picked up and dropped */}
          <div ref={table} className="relative mt-12 h-64 overflow-hidden rounded-sm bg-paper-2 md:h-72">
            <p className="caps absolute bottom-3 right-4 text-[9px] text-mute">drag the cards</p>
            {TAGS.map((t, i) => {
              const col = i % 5, row = Math.floor(i / 5);
              return (
                <motion.span key={t} drag dragConstraints={table} dragElastic={0.15} whileDrag={{ scale: 1.08, rotate: 0, zIndex: 10 }} whileHover={{ y: -3 }}
                  initial={{ opacity: 0, y: -60, rotate: 0 }} whileInView={{ opacity: 1, y: 0, rotate: ((i * 37) % 13) - 6 }} viewport={{ once: true }}
                  transition={{ type: "spring", stiffness: 160, damping: 14, delay: i * 0.04 }}
                  className={`caps absolute cursor-grab select-none px-4 py-2 text-[10px] shadow-[0_10px_24px_-12px_rgba(30,22,17,0.5)] active:cursor-grabbing ${i % 3 === 0 ? "bg-ink text-paper" : i % 3 === 1 ? "bg-paper text-ink" : "bg-gold text-ink"}`}
                  style={{ left: `${6 + col * 18 + (row % 2) * 6}%`, top: `${12 + row * 28}%` }}>
                  {t}
                </motion.span>
              );
            })}
          </div>

          <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="mt-8 text-[14px] leading-relaxed text-mute">
            {education.degree} · {education.cgpa} · {education.school}, {education.years}.<br />Anthropic certified: {education.certs.join(" · ")}.
          </motion.p>
        </div>
      </div>
    </section>
  );
}
