import {
  ArrowRightIcon,
  CalendarClockIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIncomingIcon,
  PhoneMissedIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

const incoming = [
  { icon: PhoneMissedIcon, text: "Call at 7pm, nobody answered" },
  { icon: MailIcon, text: "Enquiry sitting unread for two days" },
  { icon: MessageSquareIcon, text: "Meeting ended, no notes written" },
  { icon: CalendarClockIcon, text: "Weekly lead check, not started" },
  { icon: PhoneIncomingIcon, text: "Caller wants to book a visit" },
];

const handled = [
  {
    group: "Calls",
    rows: [
      { label: "After-hours call answered", state: "Booked a visit" },
      { label: "Message taken for your team", state: "In history" },
    ],
  },
  {
    group: "Meetings and follow-up",
    rows: [
      { label: "Next steps posted in the chat", state: "Done" },
      { label: "Follow-up drafted", state: "Needs your approval" },
    ],
  },
  {
    group: "Scheduled work",
    rows: [{ label: "Weekly lead check", state: "Running" }],
  },
];

const benefits = [
  {
    text: "After-hours calls, unread enquiries, and unfinished meeting notes land in one place instead of slipping away.",
    title: "Nothing waits overnight",
  },
  {
    text: "Each request is sorted into a call, a meeting follow-up, or scheduled work, with the outcome written down.",
    title: "Work is sorted as it arrives",
  },
  {
    text: "Payments, commitments and deletions wait for you, and every step is recorded.",
    title: "You approve what matters",
  },
];

const line: CSSProperties = { borderColor: "var(--yed-line)" };

export function HomeOverview() {
  return (
    <section
      aria-labelledby="overview-title"
      className="mt-24 md:mt-32"
      data-enter=""
    >
      <div className="yed-reveal max-w-[780px]">
        <p className="yed-eyebrow">One teammate, every gap</p>
        <h2
          className="yed-display mt-5 text-balance text-[2rem] leading-[1.08] sm:text-4xl"
          id="overview-title"
        >
          The work that slips between calls, meetings and follow-ups,{" "}
          <em className="text-secondary-foreground">handled.</em>
        </h2>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-secondary-foreground">
          Incoming calls, messages, and unfinished follow-ups are gathered,
          handled, and written down, so the day does not depend on who noticed
          first.
        </p>
      </div>

      <figure
        aria-label="Requests coming in on the left, and the same work sorted by Yed on the right, with one follow-up waiting for approval"
        className="yed-wash yed-reveal relative mt-8 overflow-hidden rounded-2xl border p-4 sm:p-8 md:p-10"
        style={line}
      >
        <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr] md:gap-6">
          <div className="yed-glass rounded-2xl border p-3 sm:p-4">
            <p className="px-1 pb-3 text-[11px] font-medium tracking-[0.16em] text-secondary-foreground uppercase">
              Coming in while you work
            </p>
            <ul className="grid gap-2">
              {incoming.map(({ icon: Icon, text }) => (
                <li
                  className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] sm:text-sm"
                  key={text}
                  style={{
                    background: "var(--yed-surface)",
                    borderColor: "var(--yed-line)",
                  }}
                >
                  <Icon
                    aria-hidden="true"
                    className="shrink-0 text-secondary-foreground"
                    size={14}
                    strokeWidth={1.6}
                  />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div
            aria-hidden="true"
            className="flex items-center justify-center gap-2 text-secondary-foreground"
          >
            <span
              className="hidden h-px w-8 md:block"
              style={{ background: "var(--yed-aluminum)" }}
            />
            <span
              className="flex size-9 items-center justify-center rounded-full border"
              style={{
                background: "var(--yed-surface)",
                borderColor: "var(--yed-line)",
              }}
            >
              <ArrowRightIcon className="rotate-90 md:rotate-0" size={15} />
            </span>
            <span
              className="hidden h-px w-8 md:block"
              style={{ background: "var(--yed-aluminum)" }}
            />
          </div>

          <div
            className="rounded-2xl border p-3 shadow-float sm:p-4"
            style={{
              background: "var(--yed-surface)",
              borderColor: "var(--yed-line)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-1 pb-3"
              style={line}
            >
              <p className="text-[13px] font-medium">Handled by Yed</p>
              <span className="text-[11px] tracking-[0.14em] text-secondary-foreground uppercase">
                Today
              </span>
            </div>
            <div className="grid gap-3 pt-3">
              {handled.map((group) => (
                <div key={group.group}>
                  <p className="px-1 pb-1.5 text-[11px] font-medium tracking-[0.16em] text-secondary-foreground uppercase">
                    {group.group}
                  </p>
                  <ul className="grid gap-1.5">
                    {group.rows.map((row) => (
                      <li
                        className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-[13px]"
                        key={row.label}
                        style={{ background: "var(--background)" }}
                      >
                        <span>{row.label}</span>
                        <span
                          className={
                            row.state === "Needs your approval"
                              ? "shrink-0 rounded-full border border-dashed px-2 py-0.5 text-[11px] font-medium"
                              : "shrink-0 text-[11px] text-secondary-foreground"
                          }
                          style={
                            row.state === "Needs your approval"
                              ? { borderColor: "var(--yed-graphite)" }
                              : undefined
                          }
                        >
                          {row.state}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </figure>

      <ul className="mt-6 grid gap-6 sm:grid-cols-3">
        {benefits.map((b) => (
          <li className="yed-reveal" key={b.title}>
            <h3 className="text-[15px] font-semibold tracking-tight sm:text-base">
              {b.title}
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-secondary-foreground">
              {b.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
