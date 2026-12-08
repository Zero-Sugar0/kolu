import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PlanCta } from "@/components/landing/plan-cta";
import {
  BROWSER_CREDIT_USD,
  CALL_MINUTES,
  MEETING_HOURS,
  MISSION_CYCLES,
} from "@/lib/billing/allowances";

const plans = [
  {
    browserCredit: BROWSER_CREDIT_USD.starter,
    calls: CALL_MINUTES.starter,
    description: "For a focused start and a capable everyday teammate.",
    featured: false,
    id: "starter" as const,
    meetings: MEETING_HOURS.starter,
    missions: MISSION_CYCLES.starter,
    name: "Starter",
    price: "$59",
  },
  {
    browserCredit: BROWSER_CREDIT_USD.growth,
    calls: CALL_MINUTES.growth,
    description: "For a busy business ready to hand off more of the work.",
    featured: true,
    id: "growth" as const,
    meetings: MEETING_HOURS.growth,
    missions: MISSION_CYCLES.growth,
    name: "Growth",
    price: "$199",
  },
  {
    browserCredit: BROWSER_CREDIT_USD.business,
    calls: CALL_MINUTES.business,
    description: "For teams with bigger goals and more work in motion.",
    featured: false,
    id: "business" as const,
    meetings: MEETING_HOURS.business,
    missions: MISSION_CYCLES.business,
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

export function PricingPage({
  showTestPlan = false,
}: {
  showTestPlan?: boolean;
}) {
  return (
    <main className="kolu-pricing" id="top">
      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Kolu home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/kolu-logo.png" width={34} />
            <span>Kolu</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link
              className="landing-nav-link landing-nav-optional"
              href="/product"
            >
              Product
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
              <ul className="pricing-allowance-list">
                <li className="pricing-credit">
                  <span>Browser credit</span>
                  <strong>${plan.browserCredit} included</strong>
                </li>
                <li className="pricing-credit">
                  <span>Calls</span>
                  <strong>{plan.calls} min included</strong>
                </li>
                <li className="pricing-credit">
                  <span>Meetings</span>
                  <strong>{plan.meetings} hours included</strong>
                </li>
                <li className="pricing-credit">
                  <span>Mission cycles</span>
                  <strong>
                    {plan.missions.toLocaleString("en-US")} a month
                  </strong>
                </li>
              </ul>
              <p className="pricing-overage">Then $0.10 a minute for calls.</p>
              <PlanCta plan={plan.id} />
            </article>
          ))}
        </section>

        {showTestPlan ? (
          <section aria-label="Test plan" className="pricing-plans">
            <article className="pricing-plan">
              <div className="pricing-plan-topline">
                <p className="pricing-plan-name">Test plan</p>
              </div>
              <p className="pricing-plan-description">
                Temporary. Confirms that payments and subscriptions work live.
              </p>
              <p className="pricing-price">
                <strong>$1</strong>
                <span>/ month</span>
              </p>
              <PlanCta plan="test" />
            </article>
          </section>
        ) : null}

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
            Each plan includes browser credit, call minutes, and meeting time.
            Calls after the included minutes are $0.10 a minute, browser time
            after the included credit is $0.07 a minute, and meeting time after
            the included hours is $1.80 an hour. Meeting time is 2 hours on
            Starter, 6 on Growth, and 12 on Business. Missions run in cycles
            toward a goal you set, and each plan includes the mission cycles
            shown above.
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
              <Link href="/product">Product</Link>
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
