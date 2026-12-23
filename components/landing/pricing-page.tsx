import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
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

const delay = (ms: number) => ({ "--yed-delay": `${ms}ms` }) as CSSProperties;

export function PricingPage() {
  return (
    <main className="yed-pricing" id="top">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <section aria-labelledby="pricing-title" className="pricing-intro">
          <Link className="pricing-back-link yed-enter" href="/">
            <ArrowLeftIcon aria-hidden="true" size={14} /> Back to Yed
          </Link>
          <div className="pricing-intro-grid">
            <div>
              <p className="yed-eyebrow yed-enter" style={delay(60)}>
                Clear plans. Room to grow.
              </p>
              <h1
                className="yed-display pricing-intro-title yed-enter"
                id="pricing-title"
                style={delay(140)}
              >
                Choose your <em>pace.</em>
              </h1>
            </div>
            <p className="pricing-intro-copy yed-enter" style={delay(240)}>
              Start with the teammate your business needs today. Add more
              capacity as your goals get bigger.
            </p>
          </div>
        </section>

        <section aria-label="Monthly plans" className="pricing-plans">
          {plans.map((plan, index) => (
            <article
              className={`pricing-plan yed-card yed-enter${
                plan.featured ? " pricing-plan-featured yed-invert" : ""
              }`}
              key={plan.name}
              style={delay(320 + index * 110)}
            >
              <div className="pricing-plan-topline">
                <p className="pricing-plan-name">{plan.name}</p>
                {plan.featured ? (
                  <span className="pricing-popular">Most room to grow</span>
                ) : null}
              </div>
              <p className="pricing-plan-description">{plan.description}</p>

              <div className="pricing-price-block">
                <p
                  aria-hidden={plan.listPrice ? undefined : true}
                  className="pricing-launch"
                >
                  {plan.listPrice ? (
                    <>
                      <s>{plan.listPrice}</s> <span>launch price</span>
                    </>
                  ) : null}
                </p>
                <p className="pricing-price">
                  <strong className="yed-display">{plan.price}</strong>
                  <span>/ month</span>
                </p>
              </div>

              <PlanCta plan={plan.id} />

              <ul className="pricing-allowance-list">
                <li className="pricing-credit">
                  <strong>{plan.chatCredits.toLocaleString("en-US")}</strong>
                  <span>chat credits</span>
                </li>
                <li className="pricing-credit">
                  <strong>Missions</strong>
                  <span>run on chat credits</span>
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
          <div className="pricing-included-head yed-reveal">
            <p className="yed-eyebrow">Every plan</p>
            <h2 className="yed-display text-balance" id="included-title">
              A teammate built <em>to follow through.</em>
            </h2>
            <p className="pricing-included-copy">
              Yed works across the places where business happens, from the
              browser to live conversations and long-running missions.
            </p>
          </div>
          <ul className="pricing-included-list yed-reveal">
            {included.map((item, index) => (
              <li key={item}>
                <span aria-hidden="true" className="pricing-included-index">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="pricing-included-text">{item}</span>
                <CheckIcon
                  aria-hidden="true"
                  className="pricing-included-check"
                  size={15}
                  strokeWidth={2}
                />
              </li>
            ))}
          </ul>
        </section>

        <aside className="pricing-credit-note yed-reveal">
          <span aria-hidden="true" className="pricing-note-mark">
            <Image
              alt=""
              className="yed-logo-mono"
              height={22}
              src="/brand/yed-mono.svg"
              width={22}
            />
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
          <Link className="pricing-note-link" href="/register">
            Meet Yed <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </aside>
      </div>
    </main>
  );
}
