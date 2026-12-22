import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { POST_SLUGS } from "@/data/slugs";

// Blog posts live in src/content/blog/<slug>.md with a small "key: value" front matter block.
export type Post = {
  slug: string;
  title: string;
  description: string;
  date: string; // ISO yyyy-mm-dd
  updated?: string;
  kind: "games" | "engineering";
  tags: string[];
  cover?: string; // path under /public
  game?: string; // related game slug
  minutes: number;
  html: string;
};

const DIR = path.join(process.cwd(), "src/content/blog");

function parse(slug: string): Post {
  const raw = fs.readFileSync(path.join(DIR, `${slug}.md`), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`Post ${slug} has no front matter`);
  const fm: Record<string, string> = {};
  for (const line of m[1].split("\n")) { const i = line.indexOf(":"); if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  const body = m[2].trim();
  const words = body.split(/\s+/).length;
  return {
    slug,
    title: fm.title,
    description: fm.description,
    date: fm.date,
    updated: fm.updated || undefined,
    kind: fm.kind === "engineering" ? "engineering" : "games",
    tags: (fm.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
    cover: fm.cover || undefined,
    game: fm.game || undefined,
    minutes: Math.max(2, Math.round(words / 220)),
    html: marked.parse(body, { async: false, gfm: true }) as string,
  };
}

let cache: Post[] | null = null;
export function getPosts(): Post[] {
  if (!cache) {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
    const missing = files.filter((f) => !POST_SLUGS.includes(f)).concat(POST_SLUGS.filter((s) => !files.includes(s)));
    if (missing.length) throw new Error(`POST_SLUGS in src/data/slugs.ts is out of sync: ${missing.join(", ")}`);
    cache = POST_SLUGS.map(parse).sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  return cache;
}
export const getPost = (slug: string) => getPosts().find((p) => p.slug === slug);
export const fmtDate = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
