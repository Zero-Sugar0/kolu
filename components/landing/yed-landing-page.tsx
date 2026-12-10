import { FaqSection } from "./faq-section";
import { HomeBento } from "./home-bento";
import { HomeFinalCta } from "./home-final-cta";
import { HomeHero } from "./home-hero";
import { HomePricingStrip } from "./home-pricing-strip";
import { HomeProductPanel } from "./home-product-panel";
import { HomeSignature } from "./home-signature";
import { HomeTrimmings } from "./home-trimmings";
import { HomeTrust } from "./home-trust";

export function YedLandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground" id="top">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
        href="#main"
      >
        Skip to content
      </a>

      <main className="mx-auto w-full max-w-6xl px-5 md:px-8" id="main">
        <HomeHero />
        <HomeProductPanel />
        <HomeSignature />
        <HomeBento />
        <HomeTrimmings />
        <HomeTrust />
        <HomePricingStrip />
        <FaqSection />
        <HomeFinalCta />
      </main>

      <div className="mx-auto w-full max-w-6xl px-5 md:px-8" />
    </div>
  );
}
