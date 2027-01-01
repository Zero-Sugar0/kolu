import {
  CalendarClockIcon,
  CheckIcon,
  MailIcon,
  PhoneIncomingIcon,
} from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";

const line: CSSProperties = { borderColor: "var(--yed-line)" };

function InputBubble({
  icon: Icon,
  meta,
  children,
  align = "left",
}: {
  align?: "left" | "right";
  children: ReactNode;
  icon: typeof MailIcon;
  meta: string;
}) {
  return (
    <div
      className={
        align === "right"
          ? "yed-glass ml-auto w-[88%] rounded-xl border px-3.5 py-3 sm:w-[78%]"
          : "yed-glass w-[88%] rounded-xl border px-3.5 py-3 sm:w-[78%]"
      }
    >
      <p className="flex items-center gap-2 text-[11px] font-medium tracking-[0.12em] text-secondary-foreground uppercase">
        <Icon aria-hidden="true" size={12} strokeWidth={1.7} />
        {meta}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug sm:text-sm">{children}</p>
    </div>
  );
}

function OutputPanel({
  label,
  note,
  pending = false,
  children,
  actions,
}: {
  actions?: [string, string];
  children: ReactNode;
  label: string;
  note: string;
  pending?: boolean;
}) {
  return (
    <div
      className={
        pending
          ? "yed-glass mt-3 ml-auto w-[94%] rounded-2xl border border-dashed p-3 sm:w-[88%] sm:p-3.5"
          : "mt-3 ml-auto w-[94%] rounded-2xl border p-3 shadow-float sm:w-[88%] sm:p-3.5"
      }
      style={
        pending
          ? { borderColor: "var(--yed-graphite)" }
          : { background: "var(--yed-surface)", borderColor: "var(--yed-line)" }
      }
    >
      <div className="flex items-center justify-between gap-3 px-0.5">
        <p className="flex items-center gap-2 text-[12px] font-medium">
          <span
            aria-hidden="true"
            className={
              pending
                ? "size-1.5 rounded-full border"
                : "size-1.5 rounded-full bg-foreground"
            }
            style={pending ? { borderColor: "var(--yed-graphite)" } : undefined}
          />
          {label}
        </p>
        <span className="text-[11px] text-secondary-foreground">{note}</span>
      </div>
      <div
        className="mt-2.5 rounded-xl px-3.5 py-3 text-[13px] leading-relaxed"
        style={{
          background: pending ? "rgb(255 255 255 / 0.55)" : "var(--background)",
        }}
      >
        {children}
      </div>
      {actions ? (
        <div className="mt-2.5 flex gap-2">
          <span
            className="rounded-lg px-3 py-1.5 text-[12px] font-medium"
            style={{
              background: "var(--yed-obsidian)",
              color: "var(--yed-alabaster)",
            }}
          >
            {actions[0]}
          </span>
          <span
            className="rounded-lg border px-3 py-1.5 text-[12px] font-medium"
            style={{
              background: "var(--yed-surface)",
              borderColor: "var(--yed-line)",
            }}
          >
            {actions[1]}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function ScenarioCard({
  title,
  text,
  wash,
  children,
}: {
  children: ReactNode;
  text: string;
  title: string;
  wash: string;
}) {
  return (
    <li className="yed-reveal flex flex-col">
      <div
        aria-hidden="true"
        className={
          "yed-card flex min-h-[19rem] flex-col justify-center rounded-2xl border p-4 sm:min-h-[21rem] sm:p-7 " +
          wash
        }
        style={line}
      >
        {children}
      </div>
      <h3 className="mt-4 text-[15px] font-semibold tracking-tight sm:text-base">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-secondary-foreground">
        {text}
      </p>
    </li>
  );
}

export function HomeScenarios() {
  return (
    <section
      aria-labelledby="scenarios-title"
      className="mt-24 md:mt-32"
      data-enter=""
    >
      <div className="yed-reveal max-w-[780px]">
        <p className="yed-eyebrow">Yed at work</p>
        <h2
          className="yed-display mt-5 text-balance text-[2rem] leading-[1.08] sm:text-4xl"
          id="scenarios-title"
        >
          Yed prepares the work.{" "}
          <em className="text-secondary-foreground">You stay in charge.</em>
        </h2>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-secondary-foreground">
          Four moments from an ordinary week. Where something needs your
          decision, Yed prepares it and waits for your approval.
        </p>
      </div>

      <div className="mt-8 grid gap-3 md:grid-cols-3">
        {[
          {
            alt: "A service van outside a house with the porch light on after hours.",
            src: "/landing/scenario-after-hours.jpg",
          },
          {
            alt: "An empty meeting room with blank notepads after a client call.",
            src: "/landing/scenario-meeting.jpg",
          },
          {
            alt: "A quiet office at the end of the day, with a closed laptop and a coat on a chair.",
            src: "/landing/scenario-evening.jpg",
          },
        ].map((photo) => (
          <figure
            className="relative aspect-[16/9] overflow-hidden rounded-2xl border"
            key={photo.src}
            style={line}
          >
            <Image
              alt={photo.alt}
              className="object-cover"
              fill
              sizes="(max-width: 768px) 100vw, 360px"
              src={photo.src}
            />
          </figure>
        ))}
      </div>

      <ul className="mt-8 grid gap-x-6 gap-y-10 md:grid-cols-2">
        <ScenarioCard
          text="Each business number is handled by an agent set up with your greeting, rules and hours. A caller can book a visit, and the call is recorded in your history."
          title="An after-hours call that books a visit"
          wash="yed-wash-a"
        >
          <InputBubble icon={PhoneIncomingIcon} meta="Incoming call · 8:12 pm">
            Hi, could I book a visit for Thursday afternoon?
          </InputBubble>
          <OutputPanel label="Call answered" note="Recorded in history">
            <p className="flex items-center gap-2">
              <CheckIcon aria-hidden="true" size={13} />
              Visit booked for Thursday afternoon
            </p>
            <p className="mt-1 text-secondary-foreground">
              Notice sent to you straight away
            </p>
          </OutputPanel>
        </ScenarioCard>

        <ScenarioCard
          text="When you ask it to, Yed joins your meeting, posts links and agreed next steps in the chat, and creates the tasks."
          title="A meeting that becomes tasks"
          wash="yed-wash-b"
        >
          <InputBubble
            align="right"
            icon={CalendarClockIcon}
            meta="Meeting ended · Google Meet"
          >
            Agreed: send the revised quote, and book the follow-up visit.
          </InputBubble>
          <OutputPanel label="Next steps posted" note="In the meeting chat">
            <ul className="grid gap-1.5">
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={13} />
                Task created: send the revised quote
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={13} />
                Task created: book the follow-up visit
              </li>
            </ul>
          </OutputPanel>
        </ScenarioCard>

        <ScenarioCard
          text="Yed asks before it sends a message or changes data in a connected app, unless you've approved that kind of action. A draft stays a draft until you say yes."
          title="A drafted follow-up waiting for approval"
          wash="yed-wash-c"
        >
          <InputBubble icon={MailIcon} meta="Quote sent · no reply yet">
            The quote went out last week and hasn&apos;t been answered.
          </InputBubble>
          <OutputPanel
            actions={["Approve", "Edit"]}
            label="Follow-up drafted"
            note="Waiting for you"
            pending
          >
            Hello, just checking whether you had any questions about the quote
            we sent. Happy to talk it through.
          </OutputPanel>
        </ScenarioCard>

        <ScenarioCard
          text="When a caller wants a visit, Yed takes the details, books against your hours, and leaves a record your team can open later."
          title="A caller who wants to book a visit"
          wash="yed-wash-d"
        >
          <InputBubble
            align="right"
            icon={PhoneIncomingIcon}
            meta="Incoming call · after hours"
          >
            I need someone to come out on Thursday morning if you have a slot.
          </InputBubble>
          <OutputPanel label="Visit requested" note="Waiting for confirmation">
            <ul className="grid gap-1.5">
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={13} />
                Preferred time noted: Thursday morning
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon aria-hidden="true" size={13} />
                Callback number saved with the request
              </li>
            </ul>
          </OutputPanel>
        </ScenarioCard>
      </ul>
    </section>
  );
}
