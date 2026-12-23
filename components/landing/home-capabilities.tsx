import {
  AppWindowIcon,
  BrainIcon,
  CalendarClockIcon,
  PhoneIcon,
  SearchIcon,
  TargetIcon,
  ZapIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { EyebrowSymbol } from "./home-visuals";

const card: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

const capabilities = [
  {
    detail: "Your greeting, rules and hours",
    icon: PhoneIcon,
    text: "Each business number is answered by an agent you configure. A caller can book a visit, leave a message, or be handed to you.",
    title: "Phone calls",
  },
  {
    detail: "Zoom, Meet, Teams, Webex, GoTo Meeting",
    icon: CalendarClockIcon,
    text: "Yed joins when you ask it to, posts links and agreed next steps in the chat, and creates the tasks.",
    title: "Meetings",
  },
  {
    detail: "A goal and a rhythm",
    icon: TargetIcon,
    text: "Yed runs each cycle, works through the plan, and marks each step. Pause, resume, or stop at any time.",
    title: "Missions",
  },
  {
    detail: "2,500+ tools",
    icon: AppWindowIcon,
    text: "Yed acts across the tools you already use: it can send the follow-up, update the record, file the task, and report back.",
    title: "Your tools",
  },
  {
    detail: "Reacts across 54+ apps",
    icon: ZapIcon,
    text: "A new email, a changed spreadsheet or a moved calendar event can trigger a step you've set, so work starts when it happens.",
    title: "Events",
  },
  {
    detail: "Prices, policies, customer history",
    icon: BrainIcon,
    text: "Yed keeps your knowledge base, your prices, your policies and your standing decisions, so nothing depends on one person remembering.",
    title: "Memory",
  },
  {
    detail: "Reach and Forge · 8,600+ endpoints",
    icon: SearchIcon,
    text: "Yed searches people, companies, contact details, search data and buying signals, so your team stops hunting across websites.",
    title: "Research",
  },
];

export function HomeCapabilities() {
  return (
    <section aria-labelledby="capabilities-title" className="mt-24 md:mt-32">
      <div className="yed-reveal grid gap-6 md:grid-cols-2 md:items-end">
        <div>
          <p className="yed-eyebrow">
            What Yed can do
            <EyebrowSymbol variant="orbit" />
          </p>
          <h2
            className="yed-display mt-5 text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="capabilities-title"
          >
            One teammate across{" "}
            <em className="text-secondary-foreground">
              the whole working day.
            </em>
          </h2>
        </div>
        <p className="max-w-md text-pretty leading-relaxed text-secondary-foreground md:justify-self-end">
          Calls, meetings and scheduled work are only part of it. Yed also acts
          in your tools, reacts to events, remembers how your business works,
          and finds the information your team needs.
        </p>
      </div>

      <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {capabilities.map(({ detail, icon: Icon, text, title }, index) => (
          <li
            className={
              index === 0
                ? "yed-card yed-reveal flex flex-col rounded-2xl border p-5 sm:col-span-2 sm:p-6"
                : "yed-card yed-reveal flex flex-col rounded-2xl border p-5 sm:p-6"
            }
            key={title}
            style={card}
          >
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-full border"
              style={{ borderColor: "var(--yed-rule)" }}
            >
              <Icon size={16} strokeWidth={1.6} />
            </span>
            <h3 className="mt-5 text-[15px] font-semibold tracking-tight sm:text-base">
              {title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-secondary-foreground">
              {text}
            </p>
            <p
              className="mt-auto border-t pt-3 text-[11px] font-medium tracking-[0.12em] text-secondary-foreground uppercase"
              style={{ borderColor: "var(--yed-line)", marginTop: "1.25rem" }}
            >
              {detail}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
