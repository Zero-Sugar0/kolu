import { EyebrowSymbol } from "./home-visuals";

const steps = [
  {
    text: "It runs each cycle on the rhythm you set, such as a weekly lead check.",
    title: "Runs each cycle",
  },
  {
    text: "It works through the plan, one step at a time.",
    title: "Works through the plan",
  },
  {
    text: "It marks each step as it completes it, so progress is on record.",
    title: "Marks each step",
  },
  {
    text: "You can pause, resume, or stop at any time.",
    title: "You can step in",
  },
];

export function HomeSignature() {
  return (
    <section aria-labelledby="signature-title" className="mt-24 md:mt-32">
      <div className="yed-reveal max-w-2xl">
        <p className="yed-eyebrow">
          Goals with a rhythm
          <EyebrowSymbol variant="rings" />
        </p>
        <h2
          className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-6xl"
          id="signature-title"
        >
          Every step,{" "}
          <em className="text-secondary-foreground">written down.</em>
        </h2>
      </div>

      <div className="relative mt-12 md:mt-16">
        <span
          aria-hidden="true"
          className="yed-reveal-line absolute top-0 right-0 left-0 hidden h-px md:block"
          style={{ background: "var(--yed-aluminum)" }}
        />
        <ol className="grid gap-10 md:grid-cols-4 md:gap-8">
          {steps.map((step, index) => (
            <li
              className="yed-reveal relative border-l pl-6 md:border-l-0 md:pt-8 md:pl-0"
              key={step.title}
              style={{ borderColor: "var(--yed-line)" }}
            >
              <span
                aria-hidden="true"
                className="absolute top-0 -left-[4.5px] size-2 rounded-full md:-top-[3.5px] md:left-0"
                style={{ background: "var(--yed-obsidian)" }}
              />
              <span
                className="text-xs font-medium tracking-[0.18em] uppercase"
                style={{ color: "var(--yed-aluminum)" }}
              >
                0{index + 1}
              </span>
              <h3 className="mt-3 text-lg font-medium tracking-tight">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                {step.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
