type StepState = "done" | "current" | "next";

const steps: { label: string; state: StepState }[] = [
  { label: "Define the target profile", state: "done" },
  { label: "Search for promising leads", state: "done" },
  { label: "Enrich useful details", state: "current" },
  { label: "Prepare the next action", state: "next" },
];

const trackClass: Record<StepState, string> = {
  current: "bg-yed-accent/50 motion-safe:animate-pulse",
  done: "bg-yed-accent",
  next: "bg-muted",
};

const stateLabel: Record<StepState, string> = {
  current: "Current step",
  done: "Done",
  next: "Up next",
};

export function HomeSignature() {
  return (
    <section
      aria-labelledby="signature-title"
      className="mx-auto mt-28 max-w-3xl text-center"
    >
      <p className="text-xs font-medium tracking-[0.18em] text-secondary-foreground uppercase">
        One mission, on record
      </p>
      <h2
        className="font-display mt-4 text-balance text-4xl leading-[1.02] tracking-tight sm:text-6xl"
        id="signature-title"
      >
        Every step, <span className="text-muted-foreground">written down.</span>
      </h2>
      <div className="mt-10 rounded-3xl bg-card p-6 text-left shadow-card md:p-8">
        <ol className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
          {steps.map((step) => (
            <li className="flex flex-col gap-3" key={step.label}>
              <span
                aria-hidden="true"
                className={`h-1.5 rounded-full ${trackClass[step.state]}`}
              />
              <span className="text-xs font-medium text-secondary-foreground">
                {stateLabel[step.state]}
              </span>
              <span className="text-sm leading-snug font-medium">
                {step.label}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mx-auto mt-6 max-w-md text-secondary-foreground">
        Each step is logged, so you can check progress or step in at any point.
      </p>
    </section>
  );
}
