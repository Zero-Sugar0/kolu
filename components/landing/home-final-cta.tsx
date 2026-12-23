import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CtaRings } from "./home-visuals";

export function HomeFinalCta() {
  return (
    <section
      aria-labelledby="final-cta-title"
      className="yed-invert yed-reveal relative isolate mt-24 mb-16 flex flex-col items-center overflow-hidden rounded-[2rem] px-6 py-16 text-center md:mt-32 md:mb-20 md:py-24"
    >
      <CtaRings />
      <Image
        alt=""
        className="yed-logo-mono relative"
        height={48}
        src="/brand/yed-mono.svg"
        width={48}
      />
      <p
        className="relative mt-8 text-sm"
        style={{ color: "var(--yed-aluminum)" }}
      >
        The teammate your business has been missing.
      </p>
      <h2
        className="yed-display relative mt-4 max-w-3xl text-balance text-5xl leading-[0.98] sm:text-7xl"
        id="final-cta-title"
      >
        Give it a goal.{" "}
        <em style={{ color: "var(--yed-aluminum)" }}>Let it run.</em>
      </h2>
      <p className="relative mt-6 max-w-md text-pretty leading-relaxed text-[#d4d4d8]">
        Set the outcome, add the rhythm, and Yed keeps the work moving while you
        stay with your clients.
      </p>
      <div className="relative mt-9 flex flex-wrap items-center justify-center gap-3">
        <Link className="yed-btn yed-btn-primary" href="/register">
          Create your account <ArrowUpRightIcon aria-hidden="true" size={15} />
        </Link>
        <Link className="yed-btn yed-btn-ghost" href="/product">
          See how Yed works
        </Link>
      </div>
    </section>
  );
}
