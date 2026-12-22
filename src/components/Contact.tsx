"use client";
import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { profile } from "@/data/profile";
import { EASE, DUR } from "@/lib/motion";

type Status = { kind: "idle" | "sending" | "ok" | "err"; msg?: string };
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export default function Contact() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const x1 = useTransform(scrollYProgress, [0, 1], ["-8%", "0%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], ["8%", "0%"]);
  const [st, setSt] = useState<Status>({ kind: "idle" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [shake, setShake] = useState(0);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next: Record<string, string> = {};
    if (!String(fd.get("name") || "").trim()) next.name = "Add your name.";
    if (!emailOk(String(fd.get("email") || ""))) next.email = "That email doesn't look right.";
    if (String(fd.get("message") || "").trim().length < 2) next.message = "Write a short message.";
    setErrs(next);
    if (Object.keys(next).length) { setShake((s) => s + 1); return; }
    setSt({ kind: "sending" });
    const form = e.currentTarget;
    try {
      const res = await fetch(profile.formspree, { method: "POST", body: fd, headers: { Accept: "application/json" } });
      if (res.ok) { form.reset(); setSt({ kind: "ok", msg: "Message sent. I'll reply to the email you gave." }); }
      else { const d = await res.json().catch(() => ({})); setSt({ kind: "err", msg: d?.errors?.[0]?.message || `That didn't go through. Try again or email ${profile.email}.` }); }
    } catch { setSt({ kind: "err", msg: `No connection. Check your network or email ${profile.email}.` }); }
  };

  const field = "w-full border-b border-ink/30 bg-transparent py-3 text-lg text-ink outline-none transition-colors duration-300 focus:border-ink";

  return (
    <section ref={ref} id="contact" className="overflow-hidden px-5 pb-16 pt-24 md:px-24 md:pb-24 md:pt-32">
      <div className="mx-auto max-w-[1440px]">
        <p className="caps mb-6 text-[10px] text-gold">Contact</p>
        <h2 className="serif uppercase leading-[0.84]">
          <motion.span style={{ x: x1 }} className="block text-[16vw] md:text-[9.5vw] 2xl:text-[8.5rem]">Let&apos;s build</motion.span>
          <motion.span style={{ x: x2 }} className="block text-right text-[16vw] text-gold md:text-[9.5vw] 2xl:text-[8.5rem]">what lasts.</motion.span>
        </h2>

        <div className="mt-16 grid gap-14 border-t border-ink pt-12 md:grid-cols-2 md:gap-24">
          <div className="space-y-8">
            <p className="max-w-md text-[16px] leading-relaxed text-ink-2">Building something that has to stay up? Tell me about the system, the team or the problem. I read every message.</p>
            <a href={`mailto:${profile.email}`} className="group inline-flex items-center gap-4 rounded-full bg-ink px-7 py-4 text-paper transition-transform duration-300 hover:scale-[1.03] active:scale-95">
              <span className="text-[15px] md:text-lg">{profile.email}</span>
              <span className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-45">↗</span>
            </a>
            <ul className="border-t border-line">
              {[["LinkedIn", profile.linkedin, "in/sampatraohake121"], ["GitHub", profile.github, "@SamieZian"], ["Instagram", profile.instagram, "@sampat_hake_"], ["Resume", profile.resume, "PDF"]].map(([l, h, note]) => (
                <li key={l} className="border-b border-line">
                  <a href={h} target="_blank" rel="noopener" className="group flex items-baseline justify-between gap-6 py-4">
                    <span className="serif text-3xl uppercase leading-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-2">{l}</span>
                    <span className="caps flex items-center gap-3 text-[10px] text-mute transition-colors group-hover:text-ink">{note}<span className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-45">↗</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <motion.form key={shake} onSubmit={submit} noValidate className="space-y-7"
            animate={shake ? { x: [0, -12, 10, -6, 4, 0] } : {}} transition={{ duration: 0.4, ease: "easeInOut" }}>
            {[{ n: "name", l: "Your name", t: "text", ac: "name" }, { n: "email", l: "Email", t: "email", ac: "email" }].map((f) => (
              <div key={f.n}>
                <label htmlFor={`c-${f.n}`} className="caps text-[10px] text-mute">{f.l}</label>
                <input id={`c-${f.n}`} name={f.n} type={f.t} autoComplete={f.ac} className={field} aria-invalid={!!errs[f.n]} aria-describedby={errs[f.n] ? `e-${f.n}` : undefined} />
                {errs[f.n] && <p id={`e-${f.n}`} className="mt-2 text-sm text-[#a33a2a]">{errs[f.n]}</p>}
              </div>
            ))}
            <div>
              <label htmlFor="c-message" className="caps text-[10px] text-mute">Message</label>
              <textarea id="c-message" name="message" rows={4} className={`${field} resize-none`} aria-invalid={!!errs.message} aria-describedby={errs.message ? "e-message" : undefined} />
              {errs.message && <p id="e-message" className="mt-2 text-sm text-[#a33a2a]">{errs.message}</p>}
            </div>
            <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="flex flex-wrap items-center gap-5">
              <button type="submit" disabled={st.kind === "sending"} className="caps h-12 rounded-full border border-ink px-8 text-[11px] transition-colors duration-300 hover:bg-ink hover:text-paper disabled:opacity-60">
                {st.kind === "sending" ? "Sending..." : st.kind === "ok" ? "Sent ✓" : "Send message"}
              </button>
              {st.msg && (
                <motion.p role="status" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: DUR.base, ease: EASE }}
                  className={`text-sm ${st.kind === "ok" ? "text-gold" : "text-[#a33a2a]"}`}>{st.msg}</motion.p>
              )}
            </div>
          </motion.form>
        </div>
      </div>
    </section>
  );
}
