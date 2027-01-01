import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { PLAN_OVERAGE_COPY, planAllowanceRows, STARTER_PLAN } from "./plans";

export function HomePricingStrip() {
  const plan = STARTER_PLAN;
  const rows = planAllowanceRows(plan);

  return (
    <section
      aria-labelledby="home-pricing-title"
      className="mt-24 md:mt-32"
      data-enter=""
    >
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
          Every plan includes the same teammate. Begin on Starter, then compare
          Growth and Business when you need more capacity.
        </p>
      </div>

      <article
        className="yed-card yed-reveal mx-auto mt-12 flex max-w-xl flex-col rounded-2xl border p-6 sm:p-7"
        style={{
          background: "var(--yed-surface)",
          borderColor: "var(--yed-line)",
        }}
      >
        <p className="text-sm font-medium tracking-[0.14em] uppercase">
          {plan.name}
        </p>
        <p className="mt-5 flex items-baseline gap-1.5">
          <span className="yed-display text-5xl">{plan.price}</span>
          <span className="text-sm opacity-70">/ month</span>
        </p>
        <p className="mt-3 text-sm leading-relaxed opacity-75">
          {plan.description}
        </p>
        <ul
          className="mt-6 grid gap-2 border-t pt-5 text-sm"
          style={{ borderColor: "var(--yed-line)" }}
        >
          {rows.map((row) => (
            <li
              className="flex items-center justify-between gap-3"
              key={row.label}
            >
              <span className="text-secondary-foreground">{row.label}</span>
              <strong className="font-medium">{row.value}</strong>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-secondary-foreground">
          {PLAN_OVERAGE_COPY}
        </p>
      </article>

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
