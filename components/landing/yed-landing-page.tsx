import { FaqSection } from "./faq-section";
import { HomeBento } from "./home-bento";
import { HomeBusinesses } from "./home-businesses";
import { HomeCapabilities } from "./home-capabilities";
import { HomeFinalCta } from "./home-final-cta";
import { HomeHero } from "./home-hero";
import { HomeOverview } from "./home-overview";
import { HomePricingStrip } from "./home-pricing-strip";
import { HomeProcess } from "./home-process";
import { HomeScenarios } from "./home-scenarios";
import { HomeTrust } from "./home-trust";
import { HomeImageBand } from "./home-visuals";
import { ScrollEnter } from "./scroll-enter";

export function YedLandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground" id="top">
      <ScrollEnter />
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
        href="#main"
      >
        Skip to content
      </a>

      <main className="mx-auto w-full max-w-6xl px-5 md:px-8" id="main">
        <HomeHero />
        <HomeOverview />
        <HomeBento />
        <HomeScenarios />
        <HomeProcess />
        <HomeCapabilities />
        <HomeImageBand />
        <HomeBusinesses />
        <HomeTrust />
        <HomePricingStrip />
        <FaqSection />
        <HomeFinalCta />
      </main>
    </div>
  );
}
