import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";
import { PlanCta } from "@/components/landing/plan-cta";
import { plans } from "@/components/landing/plans";

const included = [
  "Business teammate for planning and day-to-day work",
  "Built-in browser for research",
  "Voice calls and live meeting participation",
  "Long-running missions that keep working toward a goal",
  "Automations that act when something happens in your connected apps",
  "Connected apps, with many actions in each app",
  "Forge and Reach: 8,600+ endpoints across data and search",
  "Lead and company enrichment: verified emails, phones and company details",
  "SEO: backlinks, domain authority and search data",
  "People and contact search",
  "Company and job search",
  "Social media data",
  "Web page data, plus Google and Bing search, maps and news",
];

export function PricingPage() {
  return (
    <main className="yed-pricing" id="top">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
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
              {plan.listPrice ? (
                <p className="pricing-launch">
                  <s>{plan.listPrice}</s> <span>launch price</span>
                </p>
              ) : null}
              <p className="pricing-price">
                <strong>{plan.price}</strong>
                <span>/ month</span>
              </p>
              <ul className="pricing-allowance-list">
                <li className="pricing-credit">
                  <strong>{plan.chatCredits.toLocaleString("en-US")}</strong>
                  <span>chat credits</span>
                </li>
                <li className="pricing-credit">
                  <strong>{plan.missions}</strong>
                  <span>mission cycles</span>
                </li>
                <li className="pricing-credit">
                  <strong>{plan.automations.toLocaleString("en-US")}</strong>
                  <span>automations</span>
                </li>
                <li className="pricing-credit">
                  <strong>${plan.browserCredit}</strong>
                  <span>browser credit</span>
                </li>
                <li className="pricing-credit">
                  <strong>{plan.calls}</strong>
                  <span>call minutes</span>
                </li>
                <li className="pricing-credit">
                  <strong>{plan.meetings}</strong>
                  <span>meeting hours</span>
                </li>
                <li className="pricing-credit">
                  <strong>1</strong>
                  <span>free phone number</span>
                </li>
                <li className="pricing-credit">
                  <strong>1</strong>
                  <span>agent computer</span>
                </li>
                <li className="pricing-credit">
                  <strong>${plan.catalogCredit}</strong>
                  <span>Forge and Reach credit, then pay as you go</span>
                </li>
                <li className="pricing-credit">
                  <strong>{plan.composioCalls.toLocaleString("en-US")}</strong>
                  <span>app tool calls</span>
                </li>
                <li className="pricing-credit">
                  <strong>Unlimited</strong>
                  <span>recipes</span>
                </li>
              </ul>
              <p className="pricing-overage">
                Then $0.14 a minute for calls, $0.10 an hour for browser, and
                $1.80 an hour for meetings.
              </p>
              <PlanCta plan={plan.id} />
            </article>
          ))}
        </section>

        {/* Test plan, paused. Restore this block to show it again.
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
        */}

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
            Calls after the included minutes are $0.14 a minute, browser time
            after the included credit is $0.10 an hour, and meeting time after
            the included hours is $1.80 an hour. Meeting time is 2 hours on
            Starter, 6 on Growth, and 12 on Business. Chat credits reset each
            month: a cheap model uses 1 credit a message, a mid-tier model 7, a
            premium model 14, and Astra 27. Missions use chat credits too, at 12
            credits a cycle toward a goal you set.
          </p>
          <Link href="/register">
            Meet Yed <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </aside>
      </div>
    </main>
  );
}
