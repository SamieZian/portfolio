"use client";
import Link from "next/link";
import { useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { EASE } from "@/lib/motion";

const LINKS = [
  { href: "/#work", label: "Work" },
  { href: "/games", label: "Games" },
  { href: "/blog", label: "Blog" },
  { href: "/#contact", label: "Contact" },
];

// Masthead for inner pages (blog): same look as the home nav, real links instead of scroll buttons.
export default function PageNav({ active }: { active?: string }) {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => {
    setHidden(v > (scrollY.getPrevious() ?? 0) && v > 400);
    setSolid(v > 40);
  });
  return (
    <motion.header className="fixed inset-x-0 top-0 z-[65]" animate={{ y: hidden ? -90 : 0 }} transition={{ duration: 0.5, ease: EASE }}>
      <div className={`transition-colors duration-500 ${solid ? "bg-paper/80 backdrop-blur-md" : "bg-transparent"}`}>
        <nav className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 md:px-10 md:py-5">
          <Link href="/" className="serif text-[24px] leading-none tracking-[-0.01em] text-ink transition-opacity hover:opacity-70 md:text-[28px]">Sampat Hake</Link>
          <ul className="flex items-center gap-5 md:gap-9">
            {LINKS.map((l) => (
              <li key={l.href} className={l.label === "Work" || l.label === "Contact" ? "hidden sm:block" : ""}>
                <Link href={l.href} aria-current={active === l.label ? "page" : undefined}
                  className={`caps relative text-[11px] transition-colors hover:text-ink ${active === l.label ? "text-ink" : "text-ink-2"}`}>
                  {l.label}
                  {active === l.label && <span className="absolute -bottom-1.5 left-0 right-0 h-px bg-ink" />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </motion.header>
  );
}
