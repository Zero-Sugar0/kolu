import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FaqSection } from "./faq-section";
import { HomeBento } from "./home-bento";
import { HomeFinalCta } from "./home-final-cta";
import { HomeHero } from "./home-hero";
import { HomePricingStrip } from "./home-pricing-strip";
import { HomeProductPanel } from "./home-product-panel";
import { HomeSignature } from "./home-signature";
import { HomeTrimmings } from "./home-trimmings";
import { HomeTrust } from "./home-trust";
import { SiteFooter } from "./site-footer";

const navLinkClass =
  "rounded-full px-3 py-2 text-sm text-secondary-foreground transition-colors hover:text-foreground";

export function YedLandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground" id="top">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
        href="#main"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 px-4 pt-3 md:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-full border border-border/60 bg-card/90 py-2 pr-2 pl-4 shadow-float backdrop-blur-md">
          <Link
            aria-label="Yed home"
            className="flex items-center gap-2.5 font-semibold"
            href="/"
          >
            <Image alt="" height={28} src="/yed-logo.png" width={28} />
            <span>Yed</span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-1">
            <Link
              className={`${navLinkClass} hidden sm:inline-flex`}
              href="/product"
            >
              Product
            </Link>
            <Link className={navLinkClass} href="/pricing">
              Pricing
            </Link>
            <Link
              className={`${navLinkClass} hidden sm:inline-flex`}
              href="/login"
            >
              Sign in
            </Link>
            <Link
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90"
              href="/register"
            >
              Get started <ArrowUpRightIcon aria-hidden="true" size={14} />
            </Link>
          </nav>
        </div>
      </header>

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

      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <SiteFooter />
      </div>
    </div>
  );
}
