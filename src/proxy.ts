import { NextResponse, type NextRequest } from "next/server";
import { GAME_SLUGS, POST_SLUGS } from "@/data/slugs";

// Unknown /games/<x> and /blog/<x> must return a real 404 status (cache components streams
// notFound() with a 200). Files like /games/honk.svg pass straight through.
const known: Record<string, string[]> = { games: GAME_SLUGS, blog: POST_SLUGS };

export function proxy(req: NextRequest) {
  const [, section, slug] = req.nextUrl.pathname.split("/");
  if (!slug || slug.includes(".") || known[section]?.includes(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_missing", req.url));
}

export const config = { matcher: ["/games/:slug", "/blog/:slug"] };
