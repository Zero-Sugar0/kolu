import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CheckIcon,
  MoveUpRightIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { BROWSER_HOURS } from "@/lib/browser/allowance";

const plans = [
  {
    browserHours: BROWSER_HOURS.starter,
    description: "For a focused start and a capable everyday teammate.",
    featured: false,
    name: "Starter",
    price: "$59",
  },
  {
    browserHours: BROWSER_HOURS.growth,
    description: "For a busy business ready to hand off more of the work.",
    featured: true,
    name: "Growth",
    price: "$199",
  },
  {
    browserHours: BROWSER_HOURS.business,
    description: "For teams with bigger goals and more work in motion.",
    featured: false,
    name: "Business",
    price: "$449",
  },
];

const included = [
  "Business teammate for planning and day-to-day work",
  "Built-in browser for research",
  "Voice calls and live meeting participation",
  "Long-running missions that keep working toward a goal",
  "Lead finding, enrichment, and SEO research capabilities",
];

export function PricingPage() {
  return (
    <main className="kolu-pricing" id="top">
      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Kolu home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/kolu-logo.png" width={34} />
            <span>Kolu</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link className="landing-nav-link" href="/#capabilities">
              Capabilities
            </Link>
            <Link
              aria-current="page"
              className="landing-nav-link"
              href="/pricing"
            >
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

        <section aria-labelledby="pricing-title" className="pricing-intro">
          <Link className="pricing-back-link" href="/">
            <ArrowLeftIcon aria-hidden="true" size={14} /> Back to Kolu
          </Link>
          <p className="landing-eyebrow font-mono">
            Clear plans. Room to grow.
          </p>
          <h1 className="text-balance" id="pricing-title">
            Choose your pace.
          </h1>
          <p className="pricing-intro-copy">
            Start with the teammate your business needs today. Add more capacity
            as your goals get bigger.
          </p>
        </section>

        <section aria-label="Monthly plans" className="pricing-plans">
          {plans.map((plan) => (
            <article
              className={`pricing-plan${plan.featured ? " pricing-plan-featured" : ""}`}
              key={plan.name}
            >
              <div className="pricing-plan-topline">
                <p className="pricing-plan-name">{plan.name}</p>
                {plan.featured ? (
                  <span className="pricing-popular">Most room to grow</span>
                ) : null}
              </div>
              <p className="pricing-plan-description">{plan.description}</p>
              <p className="pricing-price">
                <strong>{plan.price}</strong>
                <span>/ month</span>
              </p>
              <div className="pricing-credit">
                <span>Browser time</span>
                <strong>
                  {plan.browserHours} hours
                  <small> / month</small>
                </strong>
              </div>
              <Link className="pricing-plan-cta" href="/register">
                Get started <MoveUpRightIcon aria-hidden="true" size={15} />
              </Link>
            </article>
          ))}
        </section>

        <section aria-labelledby="included-title" className="pricing-included">
          <div>
            <p className="landing-eyebrow font-mono">Every plan</p>
            <h2 className="text-balance" id="included-title">
              A teammate built to follow through.
            </h2>
            <p className="pricing-included-copy">
              Kolu works across the places where business happens, from the
              browser to live conversations and long-running missions.
            </p>
          </div>
          <ul>
            {included.map((item) => (
              <li key={item}>
                <CheckIcon aria-hidden="true" size={16} strokeWidth={2} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="pricing-credit-note">
          <span aria-hidden="true" className="pricing-note-mark">
            K
          </span>
          <p>
            The browser is one part of the subscription, not a browser-only
            plan. Each month the plan is credited with browser time, and each
            minute of use is debited. Starter includes 10 hours, Growth 30, and
            Business 60. When that credit is used, the browser stops until the
            next month. It is not a separate card charge.
          </p>
          <Link href="/register">
            Meet Kolu <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </aside>

        <footer className="landing-footer">
          <div className="landing-footer-main">
            <Link aria-label="Kolu home" className="landing-brand" href="/">
              <Image alt="" height={32} src="/kolu-logo.png" width={32} />
              <span>Kolu</span>
            </Link>
            <p className="landing-footer-tagline">
              Your business teammate, ready for the work ahead.
            </p>
            <nav aria-label="Footer navigation" className="landing-footer-nav">
              <Link href="/#capabilities">Capabilities</Link>
              <Link href="/login">Sign in</Link>
              <Link href="/register">Get started</Link>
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
