import { Clock3Icon } from "lucide-react";
import Image from "next/image";

export function HomeProductPanel() {
  return (
    <figure className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-[1.75rem] bg-yed-accent/10 p-3 shadow-card motion-safe:animate-landing-rise sm:p-5 md:rounded-[2rem]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:aspect-video">
        <Image
          alt="A desk with a notebook and a checked task list"
          className="object-cover"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 1024px"
          src="/landing/hero-desk.png"
        />
      </div>
      <aside
        aria-label="Yed current mission"
        className="mt-3 rounded-2xl bg-card p-5 shadow-float sm:absolute sm:bottom-10 sm:left-10 sm:mt-0 sm:w-80"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image alt="" height={36} src="/yed-logo.png" width={36} />
            <div>
              <p className="text-sm font-semibold">Yed</p>
              <p className="text-xs text-secondary-foreground">
                Business teammate
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-secondary-foreground">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-yed-accent motion-safe:animate-pulse"
            />
            Working
          </span>
        </div>
        <p className="mt-5 text-xs font-medium tracking-[0.16em] text-secondary-foreground uppercase">
          Current mission
        </p>
        <h2 className="mt-1 text-lg font-semibold">
          Find the next opportunity.
        </h2>
        <p className="mt-3 flex items-center gap-2 text-sm text-secondary-foreground">
          <Clock3Icon aria-hidden="true" size={15} />
          Continues beyond one session
        </p>
      </aside>
    </figure>
  );
}
