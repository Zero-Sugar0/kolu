import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { USE_CASES } from "@/lib/site/use-cases";
import { accentBadge } from "@/lib/ui/accents";

const lineStyle: CSSProperties = { borderColor: "var(--yed-line)" };

export function UseCasesIndex() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 md:px-8" id="top">
      <section className="pt-14 md:pt-24">
        <p className="yed-eyebrow yed-enter">Use cases</p>
        <h1 className="yed-display yed-enter mt-7 max-w-3xl text-balance text-[3rem] leading-[0.98] sm:text-6xl">
          A day with Yed,{" "}
          <em className="text-secondary-foreground">
            in ten kinds of business.
          </em>
        </h1>
        <p className="yed-enter mt-6 max-w-2xl text-pretty leading-relaxed text-secondary-foreground">
          Each page uses only features that exist today: calls, meetings,
          missions, recipes, connected apps, and the three approval modes.
        </p>
      </section>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {USE_CASES.map((item) => (
          <li key={item.slug}>
            <Link
              className="yed-card flex h-full flex-col overflow-hidden rounded-2xl border"
              href={`/use-cases/${item.slug}`}
              style={lineStyle}
            >
              <span className="relative block aspect-[4/3]">
                <Image
                  alt={item.imageAlt}
                  className="object-cover"
                  fill
                  sizes="(max-width: 768px) 100vw, 360px"
                  src={item.image}
                />
              </span>
              <span className="flex flex-1 flex-col p-5">
                <span
                  className={`inline-flex w-fit rounded-full px-2 py-0.5 text-xs ring-1 ${accentBadge(item.accent)}`}
                >
                  {item.name}
                </span>
                <span className="mt-3 text-sm leading-relaxed text-secondary-foreground">
                  {item.summary}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
