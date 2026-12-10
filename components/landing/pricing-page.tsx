import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PlanCta } from "@/components/landing/plan-cta";
import { plans } from "@/components/landing/plans";
import { SiteFooter } from "@/components/landing/site-footer";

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
    <main className="yed-pricing" id="top">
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

        <section
          aria-labelledby="pricing-title"
          className="flex flex-col items-center pt-12 pb-10 text-center md:pt-20"
        >
          <Link
            className="mb-8 inline-flex items-center gap-1.5 text-secondary-foreground text-sm transition-colors hover:text-foreground"
            href="/"
          >
            <ArrowLeftIcon aria-hidden="true" size={14} /> Back to Yed
          </Link>
          <p className="mb-5 text-xs uppercase tracking-wide text-secondary-foreground">
            Clear plans. Room to grow.
          </p>
          <h1
            className="font-display text-balance text-5xl leading-[0.98] tracking-tight sm:text-7xl md:text-8xl"
            id="pricing-title"
          >
            Choose your
            <span className="block text-muted-foreground">pace.</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-secondary-foreground sm:text-lg">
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
              Yed works across the places where business happens, from the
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
            Meet Yed <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </aside>

        <SiteFooter />
      </div>
    </main>
  );
}
