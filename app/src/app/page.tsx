import { Alive } from "@/components/landing/Alive";
import { Faq } from "@/components/landing/Faq";
import { FilmBand } from "@/components/landing/Film";
import { HomeTop } from "@/components/landing/HomeTop";
import { LivePeek } from "@/components/landing/LivePeek";
import { Modes } from "@/components/landing/Modes";
import { Admission, Comparison, Exhibits, Footer, Problem } from "@/components/landing/Sections";
import { LaunchBar } from "@/components/ui/FaucetBanner";
import { Nav } from "@/components/ui/Nav";

export default function Home() {
  return (
    <div className="landing">
      <LaunchBar />
      <Nav />
      <main>
        <HomeTop />
        <Problem />
        <Exhibits />
        <FilmBand />
        <Modes />
        <Alive />
        <LivePeek />
        <Comparison />
        <Faq />
        <Admission />
      </main>
      <Footer />
    </div>
  );
}
