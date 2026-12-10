import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function HomeFinalCta() {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="mt-28 mb-20 flex flex-col items-center text-center"
    >
      <Image alt="" height={56} src="/yed-logo.png" width={56} />
      <p className="mt-6 text-secondary-foreground">
        Ready when your next goal is.{" "}
        <Link
          className="font-medium text-foreground underline decoration-yed-accent decoration-2 underline-offset-4 hover:no-underline"
          href="/register"
        >
          Create an account
        </Link>
      </p>
      <h2
        className="font-display mt-6 text-balance text-5xl leading-[0.98] tracking-tight sm:text-7xl md:text-8xl"
        id="final-cta-title"
      >
        Give it a goal.{" "}
        <span className="text-muted-foreground">Let it run.</span>
      </h2>
      <p className="mt-6 max-w-md text-secondary-foreground">
        Set the outcome, add the context, and Yed keeps working toward it.
      </p>
      <Link
        className="mt-9 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
        href="/register"
      >
        Create your account <ArrowUpRightIcon aria-hidden="true" size={15} />
      </Link>
    </section>
  );
}
