import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy · Sampat Hake", robots: { index: false } };

export default function Privacy() {
  return (
    <main id="main" className="mx-auto min-h-screen max-w-2xl px-6 py-32">
      <Link href="/" className="caps link-u text-[10px] text-ink-2">← Back home</Link>
      <h1 className="serif mt-10 text-7xl uppercase leading-none">Privacy</h1>
      <div className="mt-8 space-y-5 text-[17px] leading-relaxed text-ink-2">
        <p>This site uses no cookies and no advertising trackers. To see how many people visit and which pages and games are popular, it uses <a className="link-u text-ink" href="https://vercel.com/docs/analytics/privacy-policy">Vercel Web Analytics</a> and Speed Insights. They are cookieless, count visits in aggregate and do not identify you or follow you across sites.</p>
        <p>If you use the contact form, your name, email and message go through <a className="link-u text-ink" href="https://formspree.io/legal/privacy-policy">Formspree</a> to my inbox. I use them only to reply, and never share or sell them.</p>
        <p>Want a message deleted? Email <a className="link-u text-ink" href="mailto:hake.sampat.121@gmail.com">hake.sampat.121@gmail.com</a>.</p>
        <p>The games on <Link className="link-u text-ink" href="/games">Honk Arcade</Link> save your progress (levels, stars, best scores) in your own browser using local storage. That data stays on your device; nothing is sent to me, and there are no ads.</p>
        <p className="caps text-[10px] text-mute">Last updated 22 December 2026</p>
      </div>
    </main>
  );
}
