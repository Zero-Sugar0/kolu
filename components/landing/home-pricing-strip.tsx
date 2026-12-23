import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";
import { plans } from "./plans";

export function HomePricingStrip() {
  return (
    <section aria-labelledby="home-pricing-title" className="mt-24 md:mt-32">
      <div className="yed-reveal grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
        <div>
          <p className="yed-eyebrow">Plans</p>
          <h2
            className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-6xl"
            id="home-pricing-title"
          >
            Start with the right{" "}
            <em className="text-secondary-foreground">amount of help.</em>
          </h2>
        </div>
        <p className="max-w-md text-pretty leading-relaxed text-secondary-foreground md:justify-self-end">
          Every plan includes the same teammate. Add capacity as your goals
          grow.
        </p>
      </div>

      <ul className="mt-12 grid gap-4 md:grid-cols-3 md:items-stretch">
        {plans.map((plan) => (
          <li
            className={
              plan.featured
                ? "yed-card yed-reveal yed-invert flex flex-col rounded-3xl border p-7"
                : "yed-card yed-reveal flex flex-col rounded-3xl border p-7"
            }
            key={plan.id}
            style={{
              background: plan.featured ? undefined : "var(--yed-surface)",
              borderColor: plan.featured
                ? "var(--yed-obsidian)"
                : "var(--yed-line)",
            }}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium tracking-[0.14em] uppercase">
                {plan.name}
              </p>
              {plan.featured ? (
                <span
                  className="rounded-full border px-2.5 py-0.5 text-[0.68rem] tracking-[0.12em] uppercase"
                  style={{ borderColor: "var(--yed-graphite)" }}
                >
                  Popular
                </span>
              ) : null}
            </div>
            <p className="mt-6 flex items-baseline gap-1.5">
              <span className="yed-display text-5xl">{plan.price}</span>
              <span className="text-sm opacity-70">/ month</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed opacity-75">
              {plan.description}
            </p>
            <ul
              className="mt-6 grid gap-2.5 border-t pt-6 text-sm"
              style={{
                borderColor: plan.featured
                  ? "var(--yed-graphite)"
                  : "var(--yed-line)",
              }}
            >
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={15} strokeWidth={2} />
                {plan.calls} call minutes
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={15} strokeWidth={2} />
                {plan.meetings} meeting hours
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={15} strokeWidth={2} />
                Missions that run on your chat credits
              </li>
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col items-center gap-3">
        <Link className="yed-btn yed-btn-ghost" href="/pricing">
          See every plan <ArrowUpRightIcon aria-hidden="true" size={15} />
        </Link>
        <p className="text-xs text-secondary-foreground">
          Calls beyond the included minutes are $0.14 a minute.
        </p>
      </div>
    </section>
  );
}
