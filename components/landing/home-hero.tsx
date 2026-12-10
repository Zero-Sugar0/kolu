import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

// A pill by default. The plain variant is the same word with no background or border.
function Chip({
  children,
  plain = false,
}: {
  children: string;
  plain?: boolean;
}) {
  if (plain) {
    return <span className="font-medium text-foreground">{children}</span>;
  }
  return (
    <span className="mx-0.5 inline-flex items-center whitespace-nowrap rounded-full bg-foreground px-2.5 py-0.5 text-sm font-medium text-background">
      {children}
    </span>
  );
}

export function HomeHero() {
  return (
    <section
      aria-labelledby="landing-title"
      className="flex flex-col items-center pt-16 pb-14 text-center md:pt-24"
    >
      <h1
        className="font-display text-balance text-5xl leading-[0.98] tracking-tight motion-safe:animate-landing-rise sm:text-7xl md:text-8xl"
        id="landing-title"
      >
        A teammate that
        <span className="block text-muted-foreground">finishes the job.</span>
      </h1>
      <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-secondary-foreground motion-safe:animate-landing-rise [animation-delay:120ms] sm:text-lg">
        Yed handles <Chip plain>research</Chip>, <Chip plain>calls</Chip>,{" "}
        <Chip plain>meetings</Chip> and <Chip plain>missions</Chip>, and keeps
        working until the goal is done.
      </p>
      <div className="mt-9 flex flex-row flex-wrap items-center justify-center gap-3 motion-safe:animate-landing-rise [animation-delay:240ms]">
        <Link
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
          href="/register"
        >
          Get started
          <ArrowUpRightIcon aria-hidden="true" size={15} />
        </Link>
        <Link
          className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-6 text-sm font-medium transition-colors hover:bg-accent"
          href="/pricing"
        >
          See pricing
        </Link>
      </div>
      <p className="mt-5 text-xs tracking-wide text-secondary-foreground uppercase">
        Plans from $59 a month
      </p>
    </section>
  );
}
