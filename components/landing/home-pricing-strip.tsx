import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";
import { plans } from "./plans";

export function HomePricingStrip() {
  return (
    <section aria-labelledby="home-pricing-title" className="mt-28 text-center">
      <p className="text-xs font-medium tracking-[0.18em] text-secondary-foreground uppercase">
        Plans
      </p>
      <h2
        className="font-display mx-auto mt-4 max-w-3xl text-balance text-4xl leading-[1.02] tracking-tight sm:text-6xl"
        id="home-pricing-title"
      >
        Start with the right amount of help.
      </h2>
      <p className="mx-auto mt-4 max-w-xl text-secondary-foreground">
        Every plan includes the same teammate. Add capacity as your goals grow.
      </p>

      <ul className="mt-12 grid gap-4 text-left md:grid-cols-3 md:items-end">
        {plans.map((plan) => (
          <li
            className={`flex flex-col rounded-3xl p-7 ${
              plan.featured
                ? "bg-foreground text-background md:py-10"
                : "bg-card shadow-card"
            }`}
            key={plan.id}
          >
            <p className="text-sm font-medium">{plan.name}</p>
            <p className="mt-4 flex items-baseline gap-1.5">
              <span className="font-display text-5xl">{plan.price}</span>
              <span className="text-sm opacity-70">/ month</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed opacity-80">
              {plan.description}
            </p>
            <ul className="mt-6 grid gap-2.5 text-sm">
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
                {plan.missions.toLocaleString("en-US")} mission cycles a month
              </li>
            </ul>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col items-center gap-3">
        <Link
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-6 text-sm font-medium transition-colors hover:bg-accent"
          href="/pricing"
        >
          See every plan <ArrowUpRightIcon aria-hidden="true" size={15} />
        </Link>
        <p className="text-xs text-secondary-foreground">
          Calls beyond the included minutes are $0.10 a minute.
        </p>
      </div>
    </section>
  );
}
