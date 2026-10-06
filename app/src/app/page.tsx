import { Hero, Marquee } from "@/components/landing/Hero";
import { LivePeek } from "@/components/landing/LivePeek";
import { Admission, Comparison, Exhibits, Footer, Problem } from "@/components/landing/Sections";
import { LaunchBar } from "@/components/ui/FaucetBanner";
import { Nav } from "@/components/ui/Nav";

export default function Home() {
  return (
    <>
      <LaunchBar />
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
