"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { profile } from "@/data/profile";
import { scrollToId, scrollToTop } from "./SmoothScroll";

function Clock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }));
    f(); const id = setInterval(f, 10000); return () => clearInterval(id);
  }, []);
  return <span suppressHydrationWarning>{t || "--:--"} IST</span>;
}

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-ink px-5 pt-8 md:px-24">
      <div className="caps mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 text-[10px] text-ink-2">
        <span>© 2026 {profile.name}</span>
        <span>Bangalore · <Clock /></span>
        <span className="flex gap-6">
          <Link href="/games" className="link-u">Honk Arcade</Link>
          <Link href="/blog" className="link-u">Blog</Link>
          <Link href="/privacy" className="link-u">Privacy</Link>
          <button onClick={() => (document.getElementById("work") ? scrollToId("work") : scrollToTop())} className="caps link-u">Back to top</button>
        </span>
      </div>
      <div aria-hidden className="serif pointer-events-none mt-6 select-none whitespace-nowrap text-center text-[19vw] leading-[0.8] tracking-[-0.02em] text-ink">
        Sampat Hake
      </div>
    </footer>
  );
}
