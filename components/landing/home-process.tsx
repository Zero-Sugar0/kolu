import { CheckIcon, PhoneIncomingIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

const tile: CSSProperties = {
  background: "var(--background)",
  borderColor: "var(--yed-line)",
};
const chip: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

const bars = [
  { h: 40, id: "b1" },
  { h: 70, id: "b2" },
  { h: 55, id: "b3" },
  { h: 90, id: "b4" },
  { h: 60, id: "b5" },
  { h: 80, id: "b6" },
  { h: 45, id: "b7" },
  { h: 75, id: "b8" },
  { h: 50, id: "b9" },
  { h: 85, id: "b10" },
  { h: 60, id: "b11" },
  { h: 40, id: "b12" },
];

function Mini({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="flex aspect-[4/3] flex-col justify-center gap-2 rounded-xl border p-3.5"
      style={tile}
    >
      {children}
    </div>
  );
}

function StepOne() {
  return (
    <Mini>
      <div className="rounded-lg border px-2.5 py-2" style={chip}>
        <p className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
          <PhoneIncomingIcon size={11} strokeWidth={1.7} />
          Incoming call
        </p>
        <p className="mt-1 text-[12px] leading-snug">
          Can I book a visit this week?
        </p>
      </div>
      <div className="ml-5 rounded-lg border px-2.5 py-2" style={chip}>
        <p className="text-[10px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
          New enquiry
        </p>
        <p className="mt-1 text-[12px] leading-snug">Asked about a quote</p>
      </div>
    </Mini>
  );
}

function StepTwo() {
  return (
    <Mini>
      <div className="rounded-lg border px-2.5 py-2" style={chip}>
        <div className="flex items-center justify-between text-[10px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
          <span>Yed answering</span>
          <span className="size-1.5 rounded-full bg-foreground" />
        </div>
        <div className="mt-2 flex h-5 items-end gap-[3px]">
          {bars.map((bar, i) => (
            <span
              className="w-1 rounded-full"
              key={bar.id}
              style={{
                background: "var(--yed-graphite)",
                height: `${bar.h}%`,
                opacity: 0.35 + (i % 3) * 0.2,
              }}
            />
          ))}
        </div>
      </div>
      <p className="flex items-center gap-1.5 px-1 text-[12px]">
        <CheckIcon size={12} />
        Visit booked, message taken
      </p>
    </Mini>
  );
}

function StepThree() {
  return (
    <Mini>
      <div
        className="rounded-lg border border-dashed px-2.5 py-2"
        style={{ borderColor: "var(--yed-graphite)" }}
      >
        <p className="text-[10px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
          Follow-up drafted
        </p>
        <div className="mt-2 grid gap-1.5">
          <span
            className="h-1.5 w-full rounded-full"
            style={{ background: "var(--yed-line)" }}
          />
          <span
            className="h-1.5 w-5/6 rounded-full"
            style={{ background: "var(--yed-line)" }}
          />
          <span
            className="h-1.5 w-2/3 rounded-full"
            style={{ background: "var(--yed-line)" }}
          />
        </div>
      </div>
      <p className="px-1 text-[11px] text-secondary-foreground">
        Not sent · waiting for you
      </p>
    </Mini>
  );
}

function StepFour() {
  return (
    <Mini>
      <div className="flex gap-2">
        <span
          className="rounded-md px-2.5 py-1 text-[11px] font-medium"
          style={{
            background: "var(--yed-obsidian)",
            color: "var(--yed-alabaster)",
          }}
        >
          Approve
        </span>
        <span
          className="rounded-md border px-2.5 py-1 text-[11px] font-medium"
          style={chip}
        >
          Edit
        </span>
      </div>
      <div className="rounded-lg border px-2.5 py-2" style={chip}>
        <p className="text-[10px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
          Recorded
        </p>
        <ul className="mt-1.5 grid gap-1 text-[12px]">
          <li className="flex items-center gap-1.5">
            <CheckIcon size={11} /> Call in history
          </li>
          <li className="flex items-center gap-1.5">
            <CheckIcon size={11} /> Follow-up approved
          </li>
        </ul>
      </div>
    </Mini>
  );
}

const steps = [
  {
    text: "A customer calls, or a request arrives while you're busy with someone else.",
    title: "A call or request comes in",
    visual: <StepOne />,
  },
  {
    text: "Yed answers with your greeting and rules, books the visit or takes the message.",
    title: "Yed handles it",
    visual: <StepTwo />,
  },
  {
    text: "Yed prepares the next step, such as a follow-up, and marks it as a draft.",
    title: "The follow-up is prepared",
    visual: <StepThree />,
  },
  {
    text: "You approve what matters, and the call and the outcome are recorded in your history.",
    title: "You approve, it's recorded",
    visual: <StepFour />,
  },
];

export function HomeProcess() {
  return (
    <section
      aria-labelledby="process-title"
      className="mt-24 md:mt-32"
      data-enter=""
    >
      <div className="yed-reveal max-w-[780px]">
        <p className="yed-eyebrow">How a request moves</p>
        <h2
          className="yed-display mt-5 text-balance text-[2rem] leading-[1.08] sm:text-4xl"
          id="process-title"
        >
          From the first ring to a{" "}
          <em className="text-secondary-foreground">recorded outcome.</em>
        </h2>
      </div>

      <ol className="mt-8 grid gap-x-3 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <li className="yed-reveal flex flex-col" key={step.title}>
            {step.visual}
            <div className="mt-4 flex items-baseline gap-2.5">
              <span
                className="yed-display text-sm"
                style={{ color: "var(--yed-aluminum)" }}
              >
                0{index + 1}
              </span>
              <h3 className="text-[15px] font-semibold tracking-tight sm:text-base">
                {step.title}
              </h3>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-secondary-foreground sm:text-sm">
              {step.text}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
