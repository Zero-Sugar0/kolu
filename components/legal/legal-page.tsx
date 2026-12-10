import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type LegalSection = { body: ReactNode[]; id: string; title: string };

// Shared layout for the public legal pages. They stand alone, outside the chat.
export function LegalPage({
  intro,
  sections,
  title,
  updated,
}: {
  intro: ReactNode;
  sections: LegalSection[];
  title: string;
  updated: string;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8">
      <section className="flex flex-col items-center pt-12 pb-10 text-center md:pt-20">
        <Link
          className="mb-8 inline-flex items-center gap-1.5 text-secondary-foreground text-sm transition-colors hover:text-foreground"
          href="/"
        >
          <ArrowLeftIcon aria-hidden="true" size={14} /> Back to Yed
        </Link>
        <p className="mb-5 text-xs uppercase tracking-wide text-secondary-foreground">
          Last updated {updated}
        </p>
        <h1 className="font-display text-balance text-5xl leading-[0.98] tracking-tight sm:text-6xl md:text-7xl">
          {title}
        </h1>
        <div className="mx-auto mt-6 max-w-2xl text-pretty text-base text-secondary-foreground leading-relaxed sm:text-lg">
          {intro}
        </div>
      </section>
      <div className="mx-auto max-w-3xl">
        <nav
          aria-label="Sections"
          className="mt-4 rounded-2xl border border-border/60 bg-card p-5 text-sm shadow-float"
        >
          <p className="mb-2 font-medium">On this page</p>
          <ol className="grid gap-1 sm:grid-cols-2">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  href={`#${section.id}`}
                >
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="mt-12 flex flex-col gap-12">
          {sections.map((section, index) => (
            <section className="scroll-mt-8" id={section.id} key={section.id}>
              <h2 className="font-display text-3xl tracking-tight sm:text-4xl">
                {index + 1}. {section.title}
              </h2>
              <div className="mt-4 flex flex-col gap-3 text-[15px] text-foreground/90 leading-7">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
