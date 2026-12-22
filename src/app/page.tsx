import Intro from "@/components/Intro";
import Nav from "@/components/Nav";
import Story from "@/components/Story";
import Numbers from "@/components/Numbers";
import Journey from "@/components/Journey";
import Tagline from "@/components/Tagline";
import About from "@/components/About";
import ArcadeTeaser from "@/components/ArcadeTeaser";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Intro />
      <Nav />
      <main id="main">
        <Story />
        <Numbers />
        <Journey />
        <Tagline />
        <About />
        <ArcadeTeaser />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
