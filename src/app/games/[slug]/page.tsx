import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import ArcadeNav from "@/components/arcade/ArcadeNav";
import GamePlayer from "@/components/arcade/GamePlayer";
import Footer from "@/components/Footer";
import { games, getGame, img } from "@/data/games";
import { GAME_SLUGS } from "@/data/slugs";
import { getPosts } from "@/lib/posts";

// FAQ pairs from the extracted page HTML
const faqOf = (html: string) => [...html.matchAll(/<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/g)].map((m) => ({ q: m[1].replace(/<[^>]+>/g, ""), a: m[2].replace(/<[^>]+>/g, "") }));

export function generateStaticParams() {
  if (games.map((g) => g.slug).join() !== GAME_SLUGS.join()) throw new Error("GAME_SLUGS in src/data/slugs.ts is out of sync with games.json");
  return games.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/games/[slug]">): Promise<Metadata> {
  const g = getGame((await params).slug);
  if (!g) return {};
  return {
    title: { absolute: g.metaTitle.replace(/, Play Free Online$/, " · Play Free Online") + " | Honk Arcade" },
    description: g.description,
    alternates: { canonical: `/games/${g.slug}` },
    openGraph: { type: "website", url: `https://sampathake.in/games/${g.slug}`, title: `${g.title}: ${g.tagline}`, description: g.description, siteName: "Sampat Hake", images: [img(g.og)] },
    twitter: { card: "summary_large_image", title: g.title, description: g.tagline, images: [img(g.og)] },
    icons: { icon: "/games/honk.svg" },
  };
}

export default async function GamePage({ params }: PageProps<"/games/[slug]">) {
  const { slug } = await params;
  const g = getGame(slug);
  if (!g) notFound();
  const idx = games.indexOf(g);
  const next = games[(idx + 1) % games.length];
  const more = games.filter((x) => x.slug !== g.slug);
  const url = `https://sampathake.in/games/${g.slug}`;
  const faq = faqOf(g.sections.find((s) => s.heading === "FAQ")?.html ?? "");
  const genre = (g.info.find((r) => r.startsWith("Genre:")) ?? "").replace("Genre:", "").trim();
  const posts = getPosts().filter((p) => p.game === g.slug || p.html.includes(`/games/${g.slug}`)).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "VideoGame",
        "@id": `${url}#game`,
        name: g.title,
        url,
        description: g.description,
        image: `https://sampathake.in${img(g.og)}`,
        screenshot: g.sections.flatMap((s) => [...s.html.matchAll(/src="([^"]+)"/g)].map((m) => `https://sampathake.in${m[1]}`)),
        genre: genre.split(",").map((x) => x.trim()).filter(Boolean),
        keywords: g.tags.join(", "),
        gamePlatform: ["Web browser", "PC", "Android browser", "iOS browser"],
        playMode: g.info.some((r) => /2 on one keyboard/.test(r)) ? ["SinglePlayer", "MultiPlayer"] : "SinglePlayer",
        applicationCategory: "GameApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR", availability: "https://schema.org/InStock" },
        inLanguage: "en",
        author: { "@type": "Person", "@id": "https://sampathake.in/#person", name: "Sampat Hake", url: "https://sampathake.in" },
        publisher: { "@type": "Person", "@id": "https://sampathake.in/#person", name: "Sampat Hake" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://sampathake.in" },
          { "@type": "ListItem", position: 2, name: "Honk Arcade", item: "https://sampathake.in/games" },
          { "@type": "ListItem", position: 3, name: g.title, item: url },
        ],
      },
      ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ArcadeNav />
      <main id="main" className="mx-auto max-w-[1440px] px-5 pt-28 md:px-24 md:pt-36">
        <nav aria-label="Breadcrumb" className="caps flex items-center gap-3 text-[10px] text-mute">
          <Link href="/games" className="link-u hover:text-ink">Honk Arcade</Link><span>/</span><span className="text-ink-2">{g.title}</span>
        </nav>
        <p className="caps mt-6 text-[10px] text-gold">Free {genre} game · play online, no download</p>
        <div className="mb-10 mt-3 flex flex-wrap items-end justify-between gap-6">
          <h1 className="serif arcade-rise text-[17vw] uppercase leading-[0.84] md:text-[8vw]">{g.title}</h1>
          <p className="flex max-w-sm items-start gap-3 text-[15px] leading-relaxed text-ink-2">
            <span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: g.color }} />{g.tagline}
          </p>
        </div>

        <GamePlayer game={g} />

        <div className="mt-24 grid gap-16 lg:grid-cols-[1fr_320px] lg:gap-24">
          <article className="arcade-prose">
            {g.sections.map((s, i) => (
              <section key={s.heading}>
                <h2><span className="caps">0{i + 1}</span>{s.heading}</h2>
                <div dangerouslySetInnerHTML={{ __html: s.html }} />
              </section>
            ))}
          </article>
          <aside className="space-y-12 lg:sticky lg:top-28 lg:self-start">
            <div>
              <h3 className="caps border-b border-ink pb-3 text-[10px] text-ink">Game info</h3>
              <dl className="text-[14px]">
                {g.info.map((row) => {
                  const [k, ...v] = row.split(":");
                  return (
                    <div key={row} className="flex justify-between gap-6 border-b border-line py-3">
                      <dt className="text-mute">{k}</dt><dd className="text-right text-ink-2">{v.join(":").trim()}</dd>
                    </div>
                  );
                })}
                <div className="flex justify-between gap-6 border-b border-line py-3"><dt className="text-mute">Made by</dt><dd><Link href="/" className="link-u text-ink-2">Sampat Hake</Link></dd></div>
              </dl>
            </div>
            {posts.length > 0 && (
              <div>
                <h3 className="caps border-b border-ink pb-3 text-[10px] text-ink">From the blog</h3>
                <ul>
                  {posts.map((p) => (
                    <li key={p.slug} className="border-b border-line">
                      <Link href={`/blog/${p.slug}`} className="group block py-3 text-[14px] leading-snug text-ink-2 transition-colors hover:text-ink">
                        {p.title} <span className="text-gold transition-transform group-hover:translate-x-1">→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="caps border-b border-ink pb-3 text-[10px] text-ink">More games</h3>
              <ul>
                {more.map((m) => (
                  <li key={m.slug} className="border-b border-line">
                    <Link href={`/games/${m.slug}`} className="group flex items-center gap-4 py-3">
                      <span className="relative h-11 w-[4.5rem] shrink-0 overflow-hidden rounded-md ring-1 ring-ink/10">
                        <Image src={img(m.card)} alt="" fill sizes="72px" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                      </span>
                      <span className="serif text-2xl uppercase leading-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1.5">{m.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <Link href={`/games/${next.slug}`} className="group mt-32 block border-t border-ink pt-10">
          <span className="caps text-[10px] text-mute">Next game →</span>
          <span className="mt-4 flex items-end justify-between gap-6">
            <span className="serif text-[15vw] uppercase leading-[0.84] transition-[color,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-4 group-hover:text-gold md:text-[7vw]">{next.title}</span>
            <span className="relative hidden aspect-video w-72 shrink-0 overflow-hidden rounded-[12px] ring-1 ring-ink/10 md:block">
              <Image src={img(next.card)} alt="" fill sizes="288px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            </span>
          </span>
        </Link>
      </main>
      <Footer />
    </>
  );
}
