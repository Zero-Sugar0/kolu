import {
  ArrowUpRightIcon,
  CheckIcon,
  Clock3Icon,
  Globe2Icon,
  ListChecksIcon,
  Mic2Icon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CapabilitiesSection } from "./capabilities-section";
import { FaqSection } from "./faq-section";
import { FeaturePreview } from "./feature-preview";

export function YedLandingPage() {
  return (
    <div className="yed-landing bg-background text-foreground" id="top">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
        href="#main"
      >
        Skip to content
      </a>

      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Yed home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/yed-logo.png" width={34} />
            <span>Yed</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link
              className="landing-nav-link landing-nav-optional"
              href="/product"
            >
              Product
            </Link>
            <Link className="landing-nav-link" href="/pricing">
              Pricing
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Get started <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </nav>
        </header>
      </div>

      <main className="landing-container" id="main">
        <section aria-labelledby="landing-title" className="landing-hero">
          <div className="landing-hero-copy">
            <h1 className="landing-title text-balance" id="landing-title">
              <span>A teammate that</span>
              <span className="landing-title-second">finishes the job.</span>
            </h1>
            <p className="landing-lede">
              Yed researches, makes calls, and keeps working until the goal is
              done.
            </p>
            <div className="landing-actions">
              <Link className="landing-primary-action" href="/register">
                Create your account
                <ArrowUpRightIcon aria-hidden="true" size={15} />
              </Link>
              <Link className="landing-secondary-action" href="/pricing">
                See pricing
              </Link>
            </div>
          </div>

          <div className="landing-hero-visual">
            <div className="landing-hero-photo">
              <Image
                alt="A desk with a notebook and a checked task list"
                className="object-cover"
                fill
                priority
                sizes="(max-width: 820px) 100vw, 30rem"
                src="/landing/hero-desk.png"
              />
            </div>
            <aside
              aria-label="Yed current mission"
              className="landing-agent-card"
            >
              <div className="landing-agent-card-head">
                <div className="landing-agent-identity">
                  <Image
                    alt="Yed agent mark"
                    height={54}
                    src="/yed-logo.png"
                    width={54}
                  />
                  <span>
                    <strong>Yed</strong>
                    <small>Business teammate</small>
                  </span>
                </div>
                <span className="landing-agent-online">
                  <i /> Ready
                </span>
              </div>
              <div className="landing-agent-task">
                <p className="font-mono">CURRENT MISSION</p>
                <h2>Find the next opportunity.</h2>
                <div className="landing-agent-steps">
                  <span>
                    <Globe2Icon aria-hidden="true" size={15} /> Researching the
                    market
                  </span>
                  <span>
                    <Mic2Icon aria-hidden="true" size={15} /> Ready for a
                    conversation
                  </span>
                  <span>
                    <ListChecksIcon aria-hidden="true" size={15} /> Keeping the
                    goal in view
                  </span>
                </div>
              </div>
              <div className="landing-agent-card-foot">
                <span>
                  <Clock3Icon aria-hidden="true" size={14} /> Works beyond one
                  session
                </span>
                <span className="landing-agent-check">
                  <CheckIcon aria-hidden="true" size={14} />
                </span>
              </div>
            </aside>
          </div>
        </section>

        <FeaturePreview />
        <CapabilitiesSection />

        <section
          aria-labelledby="mission-title"
          className="landing-mission-section"
        >
          <figure className="landing-mission-photo">
            <Image
              alt="A winding trail climbing a grey ridge"
              className="object-cover"
              fill
              sizes="(max-width: 1100px) 100vw, 1100px"
              src="/landing/mission-route.png"
            />
          </figure>
          <div className="landing-mission-copy">
            <p className="landing-eyebrow font-mono">Work with a destination</p>
            <h2 className="text-balance" id="mission-title">
              Give Yed the outcome. Keep your hands on the bigger picture.
            </h2>
            <p>
              A mission can stay active for hours or days, working through
              steps, keeping context close, and continuing until the goal is
              reached.
            </p>
            <Link className="landing-text-link" href="/product">
              Explore missions <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </div>
          <div className="landing-mission-board">
            <div className="landing-mission-board-head">
              <span className="font-mono">MISSION LOG</span>
              <span className="landing-mission-running">
                <i aria-hidden="true" /> In progress
              </span>
            </div>
            <h3>Build a qualified lead list</h3>
            <p>Researching businesses that match your criteria</p>
            <div aria-hidden="true" className="landing-mission-track">
              <span />
            </div>
            <ol>
              <li className="is-complete">
                <span>
                  <CheckIcon aria-hidden="true" size={12} />
                  <span className="sr-only">Done:</span>
                </span>
                Define the target profile
              </li>
              <li className="is-complete">
                <span>
                  <CheckIcon aria-hidden="true" size={12} />
                  <span className="sr-only">Done:</span>
                </span>
                Search for promising leads
              </li>
              <li className="is-current">
                <span aria-hidden="true">03</span>
                <span className="sr-only">Current step:</span>
                Enrich useful details
              </li>
              <li>
                <span aria-hidden="true">04</span>
                Prepare the next action
              </li>
            </ol>
          </div>
        </section>

        <section
          aria-labelledby="landing-pricing-title"
          className="landing-pricing-callout"
        >
          <div>
            <p className="landing-eyebrow font-mono">
              Make it work for your business
            </p>
            <h2 className="text-balance" id="landing-pricing-title">
              Start with the right amount of help.
            </h2>
          </div>
          <Link className="landing-primary-action" href="/pricing">
            See plans from $59 / month{" "}
            <ArrowUpRightIcon aria-hidden="true" size={15} />
          </Link>
        </section>

        <FaqSection />
      </main>

      <footer className="landing-container landing-footer">
        <div className="landing-footer-main">
          <Link aria-label="Yed home" className="landing-brand" href="/">
            <Image alt="" height={32} src="/yed-logo.png" width={32} />
            <span>Yed</span>
          </Link>
          <p className="landing-footer-tagline">
            Your business teammate, ready to help work move forward.
          </p>
          <nav aria-label="Footer navigation" className="landing-footer-nav">
            <Link href="#capabilities">Capabilities</Link>
            <Link href="/product">Product</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="#faq">FAQ</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
        <div className="landing-footer-meta font-mono">
          <span>© 2026 Yed</span>
          <Link href="#top">Back to top</Link>
        </div>
      </footer>
    </div>
  );
}
