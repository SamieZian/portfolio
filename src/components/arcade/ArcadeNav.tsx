"use client";
import Link from "next/link";
import { useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useRouter } from "next/navigation";
import { EASE } from "@/lib/motion";
import { games } from "@/data/games";

// Masthead for the games section: portfolio wordmark on the left, the studio in the middle.
export default function ArcadeNav() {
  const router = useRouter();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => {
    setHidden(v > (scrollY.getPrevious() ?? 0) && v > 400);
    setSolid(v > 40);
  });
  const random = () => router.push(`/games/${games[Math.floor(Math.random() * games.length)].slug}`);

  return (
    <motion.header className="fixed inset-x-0 top-0 z-[65]" animate={{ y: hidden ? -90 : 0 }} transition={{ duration: 0.5, ease: EASE }}>
      <div className={`transition-colors duration-500 ${solid ? "bg-paper/80 backdrop-blur-md" : "bg-transparent"}`}>
        <nav className="mx-auto grid max-w-[1440px] grid-cols-[1fr_auto] items-center px-5 py-4 md:grid-cols-[1fr_auto_1fr] md:px-10 md:py-5">
          <Link href="/" className="serif w-fit text-[24px] leading-none tracking-[-0.01em] text-ink transition-opacity duration-300 hover:opacity-70 md:text-[28px]" aria-label="Sampat Hake, home">
            Sampat Hake
          </Link>
          <Link href="/games" className="caps hidden items-center gap-3 text-[11px] text-ink-2 transition-colors hover:text-ink md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Honk Arcade <span className="text-mute">· side project</span>
          </Link>
          <div className="flex items-center justify-end gap-6">
            <Link href="/games#games" className="caps link-u hidden text-[11px] text-ink-2 hover:text-ink sm:inline">All games</Link>
            <button onClick={random} className="caps h-9 rounded-full bg-ink px-5 text-[11px] text-paper transition-transform duration-300 hover:scale-[1.04] active:scale-95">
              Random game
            </button>
          </div>
        </nav>
      </div>
    </motion.header>
  );
}
