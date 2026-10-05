import { Hero, Marquee } from "@/components/landing/Hero";
import { LivePeek } from "@/components/landing/LivePeek";
import { Admission, Comparison, Exhibits, Footer, Problem } from "@/components/landing/Sections";
import { Nav } from "@/components/ui/Nav";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <Problem />
        <Exhibits />
        <LivePeek />
        <Comparison />
        <Admission />
      </main>
      <Footer />
    </>
  );
}
