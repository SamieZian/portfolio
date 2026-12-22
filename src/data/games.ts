import raw from "./games.json";

// Honk Arcade, a side project: games content extracted from the original studio site
// (scripts/honk_extract.py). Each game itself is static and lives in public/games/<slug>/play/.
export type Game = {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  tagline: string;
  blurb: string;
  color: string;
  filters: string[];
  tags: string[];
  badge: string | null;
  featBadge?: string;
  featLine?: string;
  card: string;
  hero: string;
  og: string;
  bar: string;
  info: string[];
  sections: { heading: string; html: string }[];
};

export const games = raw as Game[];
export const img = (file: string) => `/games/img/${file}`;
export const playUrl = (slug: string) => `/games/${slug}/play/index.html`;
export const getGame = (slug: string) => games.find((g) => g.slug === slug);
export const featured = games.filter((g) => g.featLine);

export const FILTERS = [
  { id: "all", label: "All" },
  { id: "rage", label: "Rage" },
  { id: "party", label: "2 Player" },
  { id: "physics", label: "Physics" },
  { id: "driving", label: "Driving" },
  { id: "3d", label: "3D" },
];

// trophy shelf: reads each game's own save on this device
export const TROPHIES: { slug: string; label: string; read: (s: Record<string, unknown>) => string }[] = [
  { slug: "trust-issues", label: "Trust Issues deaths", read: (s) => String(s.totalDeaths ?? 0) },
  { slug: "honk-royale", label: "Honk Royale crowns", read: (s) => String(s.crowns ?? 0) },
  { slug: "sneeze-sumo", label: "Sumo matches won", read: (s) => String(s.wins ?? 0) },
  { slug: "wobble-waiter", label: "Waiter stars", read: (s) => String(Object.values((s.stars as Record<string, number>) ?? {}).reduce((a, b) => a + b, 0)) },
  { slug: "honk-city", label: "Best Honk City shift", read: (s) => "$" + String(s.best ?? 0) },
  { slug: "rickshaw-rampage", label: "Rickshaw stars", read: (s) => String(Object.values((s.levels as Record<string, { stars?: number }>) ?? {}).reduce((a, l) => a + (l.stars ?? 0), 0)) },
];
export const SAVE_KEYS: Record<string, string> = {
  "trust-issues": "trust_issues_v1",
  "honk-royale": "honk_royale_v1",
  "sneeze-sumo": "sneeze_sumo_v1",
  "wobble-waiter": "wobble_waiter_v1",
  "honk-city": "honk_city_save_v1",
  "rickshaw-rampage": "rickshaw_rampage_save_v2",
};
