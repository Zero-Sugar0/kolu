import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FaqSection } from "./faq-section";
import { FeaturePreview } from "./feature-preview";

export function KoluLandingPage() {
  return (
    <main className="kolu-landing bg-background text-foreground" id="top">
      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Kolu home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/kolu-logo.png" width={34} />
            <span>Kolu</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link className="landing-nav-link" href="#faq">
              FAQ
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Create account <ArrowUpRightIcon aria-hidden="true" size={16} />
            </Link>
          </nav>
        </header>

        <section aria-labelledby="landing-title" className="landing-hero">
          <p className="landing-eyebrow font-mono">
            An AI teammate for the work ahead
          </p>
          <h1
            className="landing-title font-sans text-balance"
            id="landing-title"
          >
            <span>Meet your new</span>
            <span className="landing-title-second">
              <Image
                alt=""
                aria-hidden="true"
                className="landing-title-mark"
                height={64}
                src="/kolu-logo.png"
                width={64}
              />
              business teammate.
            </span>
          </h1>
          <p className="landing-lede">
            Kolu helps business owners and teams plan, remember, research, and
            get work done with a teammate that keeps the bigger picture in view.
          </p>
          <div className="landing-actions">
            <Link className="landing-primary-action" href="/register">
              Create your account
              <ArrowUpRightIcon aria-hidden="true" size={17} />
            </Link>
            <Link className="landing-secondary-action" href="/login">
              Sign in
            </Link>
          </div>
          <p className="landing-note">
            Start with a conversation. Bring the rest of your work along.
          </p>
        </section>

        <FeaturePreview />

        <FaqSection />

        <footer className="landing-footer">
          <div className="landing-footer-main">
            <Link aria-label="Kolu home" className="landing-brand" href="/">
              <Image alt="" height={32} src="/kolu-logo.png" width={32} />
              <span>Kolu</span>
            </Link>
            <p className="landing-footer-tagline">
              Your business teammate—ready to help work move forward.
            </p>
            <nav aria-label="Footer navigation" className="landing-footer-nav">
              <Link href="/register">Create account</Link>
              <Link href="#faq">FAQ</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          </div>
          <div className="landing-footer-meta font-mono">
            <span>© 2026 Kolu</span>
            <Link href="#top">Back to top</Link>
          </div>
        </footer>
      </div>
      <div aria-hidden="true" className="landing-wordmark font-sans">
        KOLU
      </div>
    </main>
  );
}
