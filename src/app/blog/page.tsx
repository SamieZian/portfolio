import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import PageNav from "@/components/PageNav";
import Footer from "@/components/Footer";
import { fmtDate, getPosts } from "@/lib/posts";

const description = "Writing by Sampat Hake: devlogs and guides for the free Honk Arcade browser games, and notes on backend engineering, AI agents, MCP and LLM routing.";

export const metadata: Metadata = {
  title: "Blog · Games, devlogs and AI engineering · Sampat Hake",
  description,
  alternates: { canonical: "/blog", types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: "Sampat Hake · Blog" }] } },
  openGraph: { type: "website", url: "https://sampathake.in/blog", title: "Blog · Sampat Hake", description, siteName: "Sampat Hake" },
};

export default function Blog() {
  const posts = getPosts();
  const groups = [
    { id: "games", title: "Games & devlogs", items: posts.filter((p) => p.kind === "games") },
    { id: "engineering", title: "Engineering", items: posts.filter((p) => p.kind === "engineering") },
  ];
  return (
    <>
      <PageNav active="Blog" />
      <main id="main" className="mx-auto max-w-[1440px] px-5 pb-10 pt-32 md:px-24 md:pt-40">
        <p className="caps mb-6 text-[10px] text-gold">Blog</p>
        <h1 className="serif arcade-rise text-[18vw] uppercase leading-[0.84] md:text-[8vw]">Notes from<br /><span className="text-gold">the workbench.</span></h1>
        <p className="mt-8 max-w-xl text-[16px] leading-relaxed text-ink-2">How I build the <Link href="/games" className="link-u text-ink">Honk Arcade</Link> games, guides to playing them, and what I learn building backend and AI systems at work.</p>

        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`h-${g.id}`} className="mt-24">
            <h2 id={`h-${g.id}`} className="caps border-b border-ink pb-3 text-[10px] text-ink">{g.title}</h2>
            <ul>
              {g.items.map((p) => (
                <li key={p.slug} className="border-b border-line">
                  <Link href={`/blog/${p.slug}`} className="group grid items-center gap-5 py-8 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
                    <div>
                      <p className="caps text-[10px] text-mute">{fmtDate(p.date)} · {p.minutes} min read · {p.tags[0]}</p>
                      <h3 className="serif mt-3 text-3xl uppercase leading-[0.95] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-2 md:text-5xl">{p.title}</h3>
                      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-2">{p.description}</p>
                    </div>
                    {p.cover ? (
                      <span className="relative hidden aspect-video overflow-hidden rounded-[12px] ring-1 ring-ink/10 md:block">
                        <Image src={p.cover} alt="" fill sizes="256px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                      </span>
                    ) : <span className="caps hidden text-right text-[10px] text-gold md:block">Read →</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
