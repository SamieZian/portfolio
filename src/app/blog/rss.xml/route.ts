import { getPosts } from "@/lib/posts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function GET() {
  const items = getPosts().map((p) => `
    <item>
      <title>${esc(p.title)}</title>
      <link>https://sampathake.in/blog/${p.slug}</link>
      <guid>https://sampathake.in/blog/${p.slug}</guid>
      <pubDate>${new Date(p.date + "T00:00:00Z").toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
    </item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Sampat Hake · Blog</title>
    <link>https://sampathake.in/blog</link>
    <description>Devlogs and guides for the Honk Arcade browser games, and notes on backend and AI engineering.</description>
    <language>en</language>${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
