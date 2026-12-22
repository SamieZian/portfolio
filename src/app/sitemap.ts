import type { MetadataRoute } from "next";
import { games, img } from "@/data/games";
import { getPosts } from "@/lib/posts";

const SITE = "https://sampathake.in";
const TODAY = new Date("2026-12-22");

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getPosts();
  return [
    { url: SITE, lastModified: TODAY, changeFrequency: "monthly", priority: 1, images: [`${SITE}/profile.jpg`] },
    { url: `${SITE}/games`, lastModified: TODAY, changeFrequency: "weekly", priority: 0.9, images: games.map((g) => SITE + img(g.card)) },
    ...games.map((g) => ({ url: `${SITE}/games/${g.slug}`, lastModified: TODAY, changeFrequency: "monthly" as const, priority: 0.8, images: [SITE + img(g.hero)] })),
    { url: `${SITE}/blog`, lastModified: TODAY, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(p.updated ?? p.date), changeFrequency: "yearly" as const, priority: 0.6, ...(p.cover ? { images: [SITE + p.cover] } : {}) })),
  ];
}
