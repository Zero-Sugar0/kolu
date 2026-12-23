import {
  AudioLinesIcon,
  CalendarClockIcon,
  CheckIcon,
  ListChecksIcon,
  PauseIcon,
  PhoneForwardedIcon,
  SquareIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { EyebrowSymbol } from "@/components/landing/home-visuals";

const meetingApps = [
  "Zoom",
  "Google Meet",
  "Microsoft Teams",
  "Webex",
  "GoTo Meeting",
];

const panelStyle: CSSProperties = {
  background: "var(--background)",
  borderColor: "var(--yed-line)",
};
const lineStyle: CSSProperties = { borderColor: "var(--yed-line)" };

const missionSteps = [
  { state: "done", step: "Review new leads" },
  { state: "done", step: "Work through the plan" },
  { state: "current", step: "Follow up on replies" },
  { state: "next", step: "Report back to you" },
] as const;

const stateText = {
  current: "In progress",
  done: "Done",
  next: "Up next",
};

function Row({
  label,
  title,
  description,
  icon: Icon,
  children,
}: {
  children: ReactNode;
  description: string;
  icon: typeof AudioLinesIcon;
  label: string;
  title: string;
}) {
  return (
    <article
      className="yed-reveal grid gap-8 border-t py-12 md:grid-cols-[5rem_1fr_1fr] md:gap-10 md:py-16"
      style={lineStyle}
    >
      <div className="flex items-center gap-4 md:block">
        <span
          className="yed-display text-3xl md:text-4xl"
          style={{ color: "var(--yed-aluminum)" }}
        >
          {label}
        </span>
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-full border md:mt-6"
          style={{ borderColor: "var(--yed-rule)" }}
        >
          <Icon size={17} strokeWidth={1.6} />
        </span>
      </div>
      <div>
        <h3 className="yed-display text-balance text-3xl leading-[1.05] sm:text-4xl">
          {title}
        </h3>
        <p className="mt-4 max-w-md text-pretty leading-relaxed text-secondary-foreground">
          {description}
        </p>
      </div>
      <div className="md:pt-1">{children}</div>
    </article>
  );
}

export function HomeBento() {
  return (
    <section
      aria-labelledby="bento-title"
      className="mt-24 md:mt-32"
      id="capabilities"
    >
      <div className="yed-reveal grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
        <div>
          <p className="yed-eyebrow">
            What Yed does, day to day
            <EyebrowSymbol variant="wave" />
          </p>
          <h2
            className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-6xl"
            id="bento-title"
          >
            It picks up, shows up,{" "}
            <em className="text-secondary-foreground">and follows through.</em>
          </h2>
        </div>
        <p className="max-w-md text-pretty leading-relaxed text-secondary-foreground md:justify-self-end">
          Three parts of the working day that usually slip: the phone, the
          meeting, and the follow-up afterwards. Yed takes care of each one and
          reports back.
        </p>
      </div>

      <div className="mt-12 md:mt-16">
        <Row
          description="Each business number is handled by an agent you configure with your greeting, your rules, and your hours. A caller can book a visit, leave a message for your team, or be handed to you."
          icon={AudioLinesIcon}
          label="01"
          title="Every call gets answered."
        >
          <div className="rounded-2xl border p-4 sm:p-5" style={panelStyle}>
            <ul className="grid gap-2 text-sm">
              {[
                { icon: CalendarClockIcon, text: "Book a visit" },
                { icon: AudioLinesIcon, text: "Leave a message for your team" },
                { icon: PhoneForwardedIcon, text: "Be handed to you" },
              ].map(({ icon: ItemIcon, text }) => (
                <li
                  className="flex items-center gap-3 rounded-xl border px-3.5 py-3"
                  key={text}
                  style={lineStyle}
                >
                  <ItemIcon
                    aria-hidden="true"
                    className="text-secondary-foreground"
                    size={15}
                    strokeWidth={1.6}
                  />
                  {text}
                </li>
              ))}
            </ul>
            <p
              className="mt-4 border-t pt-4 text-xs leading-relaxed text-secondary-foreground"
              style={lineStyle}
            >
              Every call is recorded in your history, and you get a notice
              straight away, so a missed opportunity stops being a surprise.
            </p>
          </div>
        </Row>

        <Row
          description="Yed joins Zoom, Google Meet, Microsoft Teams, Webex, or GoTo Meeting when you ask it to. It posts links and agreed next steps in the chat, and it creates the tasks, so the follow-up doesn't depend on someone remembering it."
          icon={CalendarClockIcon}
          label="02"
          title="Meetings turn into action."
        >
          <div className="rounded-2xl border p-4 sm:p-5" style={panelStyle}>
            <ul className="flex flex-wrap gap-2">
              {meetingApps.map((app) => (
                <li
                  className="rounded-full border px-3 py-1 text-xs font-medium"
                  key={app}
                  style={{ borderColor: "var(--yed-rule)" }}
                >
                  {app}
                </li>
              ))}
            </ul>
            <div
              className="mt-5 border-l-2 py-1 pl-4"
              style={{ borderColor: "var(--yed-graphite)" }}
            >
              <p className="text-xs font-medium tracking-[0.14em] text-secondary-foreground uppercase">
                Posted in the chat
              </p>
              <ul className="mt-2.5 grid gap-2 text-sm">
                {[
                  "Links shared with the attendees",
                  "Agreed next steps",
                  "Tasks created",
                ].map((text) => (
                  <li className="flex items-center gap-2" key={text}>
                    <CheckIcon aria-hidden="true" size={14} />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Row>

        <Row
          description="Give Yed a goal and a rhythm, such as a weekly lead check. It runs each cycle, works through the plan, and marks each step as it completes it. You can pause, resume, or stop at any time."
          icon={ListChecksIcon}
          label="03"
          title="Work finishes on schedule."
        >
          <div className="rounded-2xl border p-4 sm:p-5" style={panelStyle}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium tracking-[0.14em] text-secondary-foreground uppercase">
                Weekly lead check
              </span>
              <span className="text-secondary-foreground">This cycle</span>
            </div>
            <ol className="mt-4 grid gap-2.5 text-sm">
              {missionSteps.map((item) => (
                <li className="flex items-center gap-3" key={item.step}>
                  <span
                    aria-hidden="true"
                    className="flex size-5 items-center justify-center rounded-full border"
                    style={{
                      background:
                        item.state === "done"
                          ? "var(--yed-obsidian)"
                          : "transparent",
                      borderColor:
                        item.state === "next"
                          ? "var(--yed-rule)"
                          : "var(--foreground)",
                      color: "var(--yed-alabaster)",
                    }}
                  >
                    {item.state === "done" ? <CheckIcon size={11} /> : null}
                    {item.state === "current" ? (
                      <span className="yed-live-dot size-1.5 rounded-full bg-foreground" />
                    ) : null}
                  </span>
                  <span
                    className={
                      item.state === "next" ? "text-secondary-foreground" : ""
                    }
                  >
                    {item.step}
                  </span>
                  <span className="sr-only">{stateText[item.state]}</span>
                </li>
              ))}
            </ol>
            <div
              className="mt-5 flex flex-wrap gap-2 border-t pt-4"
              style={lineStyle}
            >
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
                style={{ borderColor: "var(--yed-rule)" }}
              >
                <PauseIcon aria-hidden="true" size={11} /> Pause
              </span>
              <span
                className="inline-flex items-center rounded-full border px-3 py-1 text-xs"
                style={{ borderColor: "var(--yed-rule)" }}
              >
                Resume
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
                style={{ borderColor: "var(--yed-rule)" }}
              >
                <SquareIcon aria-hidden="true" size={10} /> Stop
              </span>
            </div>
          </div>
        </Row>
        <div className="border-t" style={lineStyle} />
      </div>
    </section>
  );
}
