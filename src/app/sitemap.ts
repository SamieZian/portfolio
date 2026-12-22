import type { MetadataRoute } from "next";
import { games } from "@/data/games";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://sampathake.in", lastModified: new Date("2026-12-22"), priority: 1 },
    { url: "https://sampathake.in/games", lastModified: new Date("2026-12-22"), priority: 0.8 },
    ...games.map((g) => ({ url: `https://sampathake.in/games/${g.slug}`, lastModified: new Date("2026-12-22"), priority: 0.6 })),
  ];
}
