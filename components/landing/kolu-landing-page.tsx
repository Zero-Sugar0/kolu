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
            <Link className="landing-nav-link" href="#capabilities">
              Capabilities
            </Link>
            <Link className="landing-nav-link" href="/product">
              Product
            </Link>
            <Link className="landing-nav-link" href="/pricing">
              Pricing
            </Link>
            <Link className="landing-nav-link" href="#faq">
              FAQ
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Get started <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </nav>
        </header>

        <section aria-labelledby="landing-title" className="landing-hero">
          <div className="landing-hero-copy">
            <h1 className="landing-title text-balance" id="landing-title">
              <span>Your business teammate,</span>
              <span className="landing-title-second">
                working toward the goal.
              </span>
            </h1>
            <p className="landing-lede">
              Kolu researches, takes calls, joins meetings and keeps going until
              the work is done.
            </p>
            <div className="landing-actions">
              <Link className="landing-primary-action" href="/register">
                Create your account
                <ArrowUpRightIcon aria-hidden="true" size={15} />
              </Link>
              <Link className="landing-secondary-action" href="/pricing">
                Explore pricing
              </Link>
            </div>
            <p className="landing-note">
              Start with a conversation. Give Kolu a goal to carry forward.
            </p>
          </div>

          <aside
            aria-label="Kolu agent capabilities"
            className="landing-agent-card"
          >
            <div className="landing-agent-card-head">
              <div className="landing-agent-identity">
                <Image
                  alt="Kolu agent mark"
                  height={54}
                  src="/kolu-logo.png"
                  width={54}
                />
                <span>
                  <strong>Kolu</strong>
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
        </section>

        <FeaturePreview />
        <section aria-label="Kolu at a glance" className="landing-scale-strip">
          <div>
            <strong>2,100+</strong>
            <span>tools to get work done</span>
          </div>
          <div>
            <strong>4,300+</strong>
            <span>action endpoints</span>
          </div>
          <div>
            <strong>24/7</strong>
            <span>work that keeps moving</span>
          </div>
          <Link href="/product">
            Explore what Kolu can do{" "}
            <ArrowUpRightIcon aria-hidden="true" size={15} />
          </Link>
        </section>
        <CapabilitiesSection />

        <section
          aria-labelledby="mission-title"
          className="landing-mission-section"
        >
          <div className="landing-mission-copy">
            <p className="landing-eyebrow font-mono">Work with a destination</p>
            <h2 className="text-balance" id="mission-title">
              Give Kolu the outcome. Keep your hands on the bigger picture.
            </h2>
            <p>
              A mission can stay active for hours or days—working through steps,
              keeping context close, and continuing until the goal is reached.
            </p>
            <Link className="landing-text-link" href="/product">
              Explore missions <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </div>
          <div className="landing-mission-board">
            <div className="landing-mission-board-head">
              <span className="font-mono">MISSION LOG</span>
              <span className="landing-mission-running">
                <i /> In progress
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
                  <CheckIcon size={12} />
                </span>{" "}
                Define the target profile
              </li>
              <li className="is-complete">
                <span>
                  <CheckIcon size={12} />
                </span>{" "}
                Search for promising leads
              </li>
              <li className="is-current">
                <span>03</span> Enrich useful details
              </li>
              <li>
                <span>04</span> Prepare the next action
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
              <Link href="#capabilities">Capabilities</Link>
              <Link href="/product">Product</Link>
              <Link href="/pricing">Pricing</Link>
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
    </main>
  );
}
