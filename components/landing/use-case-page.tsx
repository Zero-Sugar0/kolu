import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { UseCase } from "@/lib/site/use-cases";
import { accentBadge } from "@/lib/ui/accents";

const lineStyle: CSSProperties = { borderColor: "var(--yed-line)" };
const panelStyle: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

export function UseCasePage({ item }: { item: UseCase }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 md:px-8" id="top">
      <p className="pt-10 text-sm">
        <Link className="underline underline-offset-4" href="/use-cases">
          All use cases
        </Link>
      </p>
      <section className="mt-6 grid gap-8 md:grid-cols-[1.1fr_0.9fr] md:items-end">
        <div>
          <p
            className={`inline-flex rounded-full px-2 py-0.5 text-xs ring-1 ${accentBadge(item.accent)}`}
          >
            {item.name}
          </p>
          <h1 className="yed-display mt-5 text-balance text-[2.6rem] leading-[0.98] sm:text-6xl">
            A day with Yed
          </h1>
          <p className="mt-5 max-w-xl leading-relaxed text-secondary-foreground">
            {item.summary}
          </p>
          {item.phoneNote ? (
            <p className="mt-3 text-sm text-secondary-foreground">
              Yed phone numbers are available in the US and Canada only.
            </p>
          ) : null}
        </div>
        <figure
          className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] border"
          style={lineStyle}
        >
          <Image
            alt={item.imageAlt}
            className="object-cover"
            fill
            priority
            sizes="(max-width: 768px) 100vw, 520px"
            src={item.image}
          />
        </figure>
      </section>

      <section className="mt-16">
        <h2 className="yed-display text-3xl sm:text-4xl">Hour by hour</h2>
        <ol className="mt-8 border-t" style={lineStyle}>
          {item.day.map((row) => (
            <li
              className="grid gap-2 border-b py-5 sm:grid-cols-[7rem_1fr]"
              key={`${row.time}-${row.text}`}
              style={lineStyle}
            >
              <p className="text-sm font-medium">{row.time}</p>
              <p className="text-sm leading-relaxed text-secondary-foreground">
                {row.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 grid gap-4 md:grid-cols-2">
        <article className="rounded-2xl border p-6" style={panelStyle}>
          <h2 className="text-lg font-medium">What Yed handles</h2>
          <ul className="mt-4 grid gap-3 text-sm leading-relaxed text-secondary-foreground">
            {item.handles.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border p-6" style={panelStyle}>
          <h2 className="text-lg font-medium">Apps to connect</h2>
          <ul className="mt-4 grid gap-3 text-sm leading-relaxed text-secondary-foreground">
            {item.apps.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border p-6" style={panelStyle}>
          <h2 className="text-lg font-medium">What asks for approval</h2>
          <ul className="mt-4 grid gap-3 text-sm leading-relaxed text-secondary-foreground">
            {item.approval.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border p-6" style={panelStyle}>
          <h2 className="text-lg font-medium">What gets tracked</h2>
          <ul className="mt-4 grid gap-3 text-sm leading-relaxed text-secondary-foreground">
            {item.tracks.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
      </section>
    </main>
  );
}
