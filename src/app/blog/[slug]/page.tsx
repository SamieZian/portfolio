import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import PageNav from "@/components/PageNav";
import Footer from "@/components/Footer";
import { fmtDate, getPost, getPosts } from "@/lib/posts";
import { getGame, img } from "@/data/games";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const p = getPost((await params).slug);
  if (!p) return {};
  const images = p.cover ? [p.cover] : undefined;
  return {
    title: { absolute: p.title.length > 58 ? p.title : `${p.title} · Sampat Hake` },
    description: p.description,
    alternates: { canonical: `/blog/${p.slug}` },
    authors: [{ name: "Sampat Hake", url: "https://sampathake.in" }],
    openGraph: { type: "article", url: `https://sampathake.in/blog/${p.slug}`, title: p.title, description: p.description, siteName: "Sampat Hake", publishedTime: p.date, modifiedTime: p.updated ?? p.date, authors: ["Sampat Hake"], tags: p.tags, images },
    twitter: { card: "summary_large_image", title: p.title, description: p.description, images },
  };
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const game = p.game ? getGame(p.game) : undefined;
  const more = getPosts().filter((x) => x.slug !== p.slug).sort((a, b) => Number(b.kind === p.kind) - Number(a.kind === p.kind)).slice(0, 3);
  const url = `https://sampathake.in/blog/${p.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: p.title,
        description: p.description,
        url,
        mainEntityOfPage: url,
        datePublished: p.date,
        dateModified: p.updated ?? p.date,
        image: p.cover ? `https://sampathake.in${p.cover}` : "https://sampathake.in/opengraph-image.png",
        keywords: p.tags.join(", "),
        author: { "@type": "Person", "@id": "https://sampathake.in/#person", name: "Sampat Hake", url: "https://sampathake.in" },
        publisher: { "@type": "Person", "@id": "https://sampathake.in/#person", name: "Sampat Hake" },
        ...(game ? { about: { "@type": "VideoGame", name: game.title, url: `https://sampathake.in/games/${game.slug}` } } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://sampathake.in" },
          { "@type": "ListItem", position: 2, name: "Blog", item: "https://sampathake.in/blog" },
          { "@type": "ListItem", position: 3, name: p.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageNav active="Blog" />
      <main id="main" className="mx-auto max-w-[1440px] px-5 pt-32 md:px-24 md:pt-40">
        <nav aria-label="Breadcrumb" className="caps flex items-center gap-3 text-[10px] text-mute">
          <Link href="/blog" className="link-u hover:text-ink">Blog</Link><span>/</span><span className="text-ink-2">{p.tags[0]}</span>
        </nav>
        <header className="mt-8 max-w-5xl">
          <h1 className="serif arcade-rise text-[11vw] uppercase leading-[0.9] md:text-[5.2vw] xl:text-[4.6rem]">{p.title}</h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-2">{p.description}</p>
          <p className="caps mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[10px] text-mute">
            <span>By <Link href="/" className="link-u text-ink-2">Sampat Hake</Link></span>
            <time dateTime={p.date}>{fmtDate(p.date)}</time>
            <span>{p.minutes} min read</span>
          </p>
        </header>

        {p.cover && (
          <div className="relative mt-12 aspect-[1200/630] max-w-5xl overflow-hidden rounded-[18px] ring-1 ring-ink/10">
            <Image src={p.cover} alt={game ? `${game.title} gameplay` : ""} fill priority sizes="(min-width: 1280px) 1024px, 92vw" className="object-cover" />
          </div>
        )}

        <div className="mt-16 grid gap-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-20">
          <article className="post-prose max-w-[68ch]" dangerouslySetInnerHTML={{ __html: p.html }} />
          <aside className="space-y-10 lg:sticky lg:top-28 lg:self-start">
            {game && (
              <Link href={`/games/${game.slug}`} className="group block rounded-[16px] bg-ink p-5 text-paper">
                <span className="relative block aspect-video overflow-hidden rounded-[10px]">
                  <Image src={img(game.card)} alt={game.title} fill sizes="300px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                </span>
                <span className="caps mt-4 block text-[10px] text-gold-2">Free · in your browser</span>
                <span className="serif mt-2 block text-3xl uppercase leading-none">{game.title}</span>
                <span className="caps mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-gold px-5 text-[10px] text-ink transition-transform group-hover:scale-[1.04]">▶ Play now</span>
              </Link>
            )}
            <div>
              <h2 className="caps border-b border-ink pb-3 text-[10px] text-ink">Tags</h2>
              <ul className="mt-4 flex flex-wrap gap-2">{p.tags.map((t) => <li key={t} className="caps border border-line px-2.5 py-1 text-[9px] text-ink-2">{t}</li>)}</ul>
            </div>
          </aside>
        </div>

        <section aria-labelledby="more" className="mt-28">
          <h2 id="more" className="caps border-b border-ink pb-3 text-[10px] text-ink">Keep reading</h2>
          <ul className="grid gap-x-10 md:grid-cols-3">
            {more.map((m) => (
              <li key={m.slug} className="border-b border-line">
                <Link href={`/blog/${m.slug}`} className="group block py-6">
                  <span className="caps text-[10px] text-mute">{m.tags[0]}</span>
                  <span className="serif mt-2 block text-2xl uppercase leading-[0.95] transition-transform duration-500 group-hover:translate-x-1.5">{m.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
