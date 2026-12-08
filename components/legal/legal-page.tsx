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
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-border/60 border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link className="font-semibold tracking-tight" href="/">
            Kolu
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link className="underline-offset-4 hover:underline" href="/terms">
              Terms
            </Link>
            <Link
              className="underline-offset-4 hover:underline"
              href="/privacy"
            >
              Privacy
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="font-semibold text-3xl tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          Last updated {updated}
        </p>
        <div className="mt-6 text-[15px] leading-7 text-foreground/90">
          {intro}
        </div>
        <nav
          aria-label="Sections"
          className="mt-8 rounded-xl border border-border/60 p-4 text-sm"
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
        <div className="mt-10 flex flex-col gap-10">
          {sections.map((section, index) => (
            <section className="scroll-mt-8" id={section.id} key={section.id}>
              <h2 className="font-semibold text-xl tracking-tight">
                {index + 1}. {section.title}
              </h2>
              <div className="mt-3 flex flex-col gap-3">{section.body}</div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
