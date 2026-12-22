"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { img, playUrl, type Game } from "@/data/games";
import { EASE, EASE_IN, DUR } from "@/lib/motion";

// Cover with a play button; the game iframe only loads when asked (keeps the page fast).
export default function GamePlayer({ game }: { game: Game }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [playing, setPlaying] = useState(false);
  const url = playUrl(game.slug);

  const start = () => setPlaying(true);
  const full = () => {
    start();
    const el = box.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => window.open(url, "_blank"));
    else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else window.open(url, "_blank");
  };

  return (
    <div>
      <motion.div ref={box} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.slow, ease: EASE, delay: 0.2 }}
        className="relative mx-auto aspect-video w-full max-w-[calc(80svh*16/9)] overflow-hidden rounded-[18px] bg-ink shadow-[0_40px_80px_-40px_rgba(30,22,17,0.7)] ring-1 ring-ink/10">
        {playing && (
          <iframe ref={frame} src={url} title={`${game.title} game`} allow="autoplay; fullscreen; gamepad" allowFullScreen
            onLoad={() => frame.current?.focus()} className="absolute inset-0 h-full w-full border-0" />
        )}
        <AnimatePresence>
          {!playing && (
            <motion.button key="cover" onClick={start} aria-label={`Play ${game.title}`} className="group absolute inset-0 cursor-pointer"
              exit={{ opacity: 0, scale: 1.04, transition: { duration: DUR.base, ease: EASE_IN } }}>
              <Image src={img(game.hero)} alt="" fill priority sizes="(min-width: 1440px) 1240px, 92vw" className="object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
              <span className="absolute inset-0 grid place-items-center">
                <span className="relative grid h-24 w-24 place-items-center md:h-32 md:w-32">
                  <motion.span aria-hidden className="absolute inset-0 rounded-full border border-gold-2"
                    animate={{ scale: [1, 1.5], opacity: [0.8, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }} />
                  <span className="caps grid h-full w-full place-items-center rounded-full bg-gold text-[11px] text-ink shadow-[0_20px_40px_-10px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
                    ▶ Play
                  </span>
                </span>
              </span>
              <span className="caps absolute bottom-5 left-5 text-left text-[10px] text-paper/80 md:bottom-7 md:left-7">Click to load · {game.bar}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
      <div className="caps mx-auto mt-4 flex max-w-[calc(80svh*16/9)] flex-wrap items-center justify-between gap-4 text-[10px] text-ink-2">
        <span>{game.bar}</span>
        <span className="flex gap-6">
          <button onClick={full} className="link-u caps hover:text-ink">⛶ Full screen</button>
          <a href={url} target="_blank" rel="noopener" className="link-u hover:text-ink">Open in new tab ↗</a>
        </span>
      </div>
    </div>
  );
}
