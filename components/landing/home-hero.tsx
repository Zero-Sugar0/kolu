import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { HomeProductPanel } from "./home-product-panel";
import { HeroOrbit } from "./home-visuals";

const pillars = [
  { label: "Calls", text: "Every call gets answered" },
  { label: "Meetings", text: "Meetings turn into action" },
  { label: "Missions", text: "Work finishes on schedule" },
];

export function HomeHero() {
  return (
    <section aria-labelledby="landing-title" className="pt-14 md:pt-20">
      <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        <div className="flex flex-col items-start">
          <p className="yed-eyebrow yed-enter">Yed · Business teammate</p>
          <h1
            className="yed-display yed-enter mt-7 text-balance text-[3.1rem] leading-[0.98] sm:text-7xl lg:text-[5.25rem]"
            id="landing-title"
            style={{ "--yed-delay": "90ms" } as CSSProperties}
          >
            The teammate your business{" "}
            <em className="text-secondary-foreground">has been missing.</em>
          </h1>
          <p
            className="yed-enter mt-7 max-w-xl text-pretty text-base leading-relaxed text-secondary-foreground sm:text-lg"
            style={{ "--yed-delay": "180ms" } as CSSProperties}
          >
            Yed answers your phone, joins your meetings, and keeps the work
            moving after the call ends, so nothing slips while you&apos;re with
            a client.
          </p>
          <div
            className="yed-enter mt-9 flex flex-wrap items-center gap-3"
            style={{ "--yed-delay": "270ms" } as CSSProperties}
          >
            <Link className="yed-btn yed-btn-primary" href="/register">
              Get started
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link className="yed-btn yed-btn-ghost" href="/product">
              See how Yed works
            </Link>
          </div>
          <p
            className="yed-enter mt-5 text-xs tracking-[0.14em] text-secondary-foreground uppercase"
            style={{ "--yed-delay": "340ms" } as CSSProperties}
          >
            Plans from $299 a month
          </p>
          <p className="mt-3 inline-flex rounded-full bg-sky-500/10 px-2.5 py-1 font-medium text-[11px] text-sky-800 ring-1 ring-sky-500/20 md:hidden dark:text-sky-300">
            Calls, meetings, and follow-through
          </p>
        </div>

        <div
          className="yed-enter"
          style={{ "--yed-delay": "260ms" } as CSSProperties}
        >
          <div className="relative isolate">
            <HeroOrbit />
            <HomeProductPanel />
          </div>
        </div>
      </div>

      <ul
        className="yed-enter mt-16 grid border-y sm:grid-cols-3 md:mt-24"
        style={
          {
            "--yed-delay": "420ms",
            borderColor: "var(--yed-line)",
          } as CSSProperties
        }
      >
        {pillars.map((pillar, index) => (
          <li
            className="flex items-baseline gap-4 border-b py-5 last:border-b-0 sm:border-b-0 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0"
            key={pillar.label}
            style={{ borderColor: "var(--yed-line)" }}
          >
            <span
              aria-hidden="true"
              className="yed-display text-sm"
              style={{ color: "var(--yed-aluminum)" }}
            >
              0{index + 1}
            </span>
            <span>
              <span className="block text-[0.7rem] font-medium tracking-[0.18em] text-secondary-foreground uppercase">
                {pillar.label}
              </span>
              <span className="mt-1 block text-base font-medium">
                {pillar.text}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
