import type { Metadata } from "next";
import ArcadeNav from "@/components/arcade/ArcadeNav";
import ArcadeHero from "@/components/arcade/ArcadeHero";
import ArcadeLibrary from "@/components/arcade/ArcadeLibrary";
import { Marquee, Pillars, Trophies } from "@/components/arcade/ArcadeExtras";
import Footer from "@/components/Footer";
import { games } from "@/data/games";

const title = "Honk Arcade · Free funny browser games by Sampat Hake";
const description = "Honk Arcade is Sampat Hake's side project: free, funny browser games you can play instantly on PC or phone. Rage platformers, bumper car battles, 2 player sumo and physics chaos. No download, no sign-up.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/games" },
  openGraph: { type: "website", url: "https://sampathake.in/games", title: "Honk Arcade: Small games. Big chaos.", description, siteName: "Sampat Hake", images: ["/games/img/og-honk-royale.jpg"] },
  twitter: { card: "summary_large_image", title: "Honk Arcade: Small games. Big chaos.", description, images: ["/games/img/og-honk-royale.jpg"] },
  icons: { icon: "/games/honk.svg" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Honk Arcade games",
  itemListElement: games.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `https://sampathake.in/games/${g.slug}`, name: g.title })),
};

export default function Games() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ArcadeNav />
      <main id="main">
        <ArcadeHero />
        <Marquee />
        <ArcadeLibrary />
        <Trophies />
        <Pillars />
      </main>
      <Footer />
    </>
  );
}
