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
      <div className="grid gap-14 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-20 lg:gap-24">
        {/* left: arched portrait + the facts, sticky so the column never leaves a hole */}
        <div className="md:sticky md:top-24 md:self-start">
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: "-10%" }} className="relative mx-auto w-full max-w-sm md:mx-0 md:max-w-[19rem] lg:max-w-[21rem]">
            <motion.div variants={{ hidden: { clipPath: "inset(100% 0 0 0 round 999px 999px 0 0)" }, show: { clipPath: "inset(0% 0 0 0 round 999px 999px 0 0)", transition: { duration: 1.3, ease: EASE } } }}
              className="relative aspect-[4/5] overflow-hidden rounded-t-full bg-paper-3">
              <motion.div style={{ y: imgY }} className="absolute inset-[-8%]">
                <Image src="/profile.jpg" alt="Portrait of Sampat Hake" fill sizes="(min-width: 768px) 340px, 100vw" quality={90} className="object-cover object-[50%_30%] contrast-[1.05] sepia-[0.35] saturate-[0.8]" />
              </motion.div>
            </motion.div>
            <p className="caps mt-4 flex justify-between text-[10px] text-mute"><span>{profile.name}</span><span>{profile.location}</span></p>
          </motion.div>

          <motion.dl {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="mx-auto mt-8 max-w-sm border-t border-ink text-[14px] md:max-w-none">
            {[
              ["Degree", education.degree],
              ["University", `${education.school}, ${education.years}`],
              ["CGPA", education.cgpa],
              ["Anthropic certified", education.certs.join(" · ")],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-4 border-b border-line py-3.5">
                <dt className="caps pt-0.5 text-[10px] text-mute">{k}</dt>
                <dd className="leading-relaxed text-ink-2">{v}</dd>
              </div>
            ))}
          </motion.dl>
        </div>

        <div>
          <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="caps mb-6 text-[10px] text-gold">About</motion.p>
          <motion.h2 {...reveal} transition={{ duration: DUR.slow, ease: EASE }} className="serif text-[15vw] uppercase leading-[0.86] md:text-[6.4vw] xl:text-8xl">
            Production first.<br /><span className="text-gold">Clever prompts second.</span>
          </motion.h2>
          <div className="mt-10 grid gap-6 text-[16px] leading-relaxed text-ink-2 lg:grid-cols-2 lg:gap-10">
            <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE, delay: 0.08 }}>
              I&apos;m a backend engineer in Bangalore. Today I work on lending at Kotak Mahindra Bank, where a loan moves from application to disbursement and every step has to be correct and auditable.
            </motion.p>
            <motion.p {...reveal} transition={{ duration: DUR.slow, ease: EASE, delay: 0.16 }}>
              Before that I was the founding engineer at Clientell AI, building the platform that lets AI agents work inside a company&apos;s own tools. Earlier: ERP sync, event pipelines and serverless at scale. So I treat LLM systems as production systems.
            </motion.p>
          </div>

          {/* the tag table: cards can be picked up and dropped */}
          <div className="mt-14 flex items-baseline justify-between border-t border-ink pt-3">
            <p className="caps text-[10px] text-ink">What I work with</p>
            <p className="caps text-[9px] text-mute">Drag the cards</p>
          </div>
          <div ref={table} className="relative mt-4 h-60 overflow-hidden rounded-[14px] bg-paper-2 md:h-64">
            {TAGS.map((t, i) => {
              const col = i % 4, row = Math.floor(i / 4);
              return (
                <motion.span key={t} drag dragConstraints={table} dragElastic={0.15} whileDrag={{ scale: 1.08, rotate: 0, zIndex: 10 }} whileHover={{ y: -3 }}
                  initial={{ opacity: 0, y: -60, rotate: 0 }} whileInView={{ opacity: 1, y: 0, rotate: ((i * 37) % 11) - 5 }} viewport={{ once: true }}
                  transition={{ type: "spring", stiffness: 160, damping: 14, delay: i * 0.04 }}
                  className={`caps absolute cursor-grab select-none whitespace-nowrap px-4 py-2 text-[10px] shadow-[0_10px_24px_-12px_rgba(30,22,17,0.5)] active:cursor-grabbing ${(i + row) % 3 === 0 ? "bg-ink text-paper" : (i + row) % 3 === 1 ? "bg-paper text-ink" : "bg-gold text-ink"}`}
                  style={{ left: `${5 + col * 24 + (row % 2) * 4}%`, top: `${14 + row * 27}%` }}>
                  {t}
                </motion.span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
