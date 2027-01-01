import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { RECIPE_COUNT } from "@/lib/site/use-cases";

const lineStyle: CSSProperties = { borderColor: "var(--yed-line)" };
const panelStyle: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

const loop = [
  {
    text: "Phone calls on a US or Canada Yed number, new email or form events from connected apps, the owner's messages, and meetings the bot attends.",
    title: "Capture every call, email, and meeting",
  },
  {
    text: "Each signal becomes a task, a plan, or a calendar entry the same hour. Customer records stay in the apps the business connects.",
    title: "Turn it into a record",
  },
  {
    text: "Research, drafts, tasks, memory, and documents run freely. Payments, deletions, calls, meeting joins, and outbound sends follow the owner's approval mode.",
    title: "Do the safe work, ask for the rest",
  },
  {
    text: "After every finished call or meeting, the follow-up pipeline stores commitments, creates tasks, and drafts a recap to a verified contact.",
    title: "Close the loop",
  },
  {
    text: "The daily check messages the owner only when something needs them. Recipes run on a schedule or a trigger. Missions work a goal in cycles.",
    title: "Review on a clock",
  },
  {
    text: "The business report, dashboards, and owner notices cover what was done, what is open, and what still needs a decision.",
    title: "Report",
  },
];

const runsOn = [
  {
    detail: "US and Canada numbers",
    text: "A voice agent answers with the business greeting, takes a message, transfers, creates tasks, and books callbacks. It cannot book a calendar slot or send email during the call.",
    title: "Phone line",
  },
  {
    detail: "Joins when asked",
    text: "The meeting bot joins Zoom, Meet, Teams, Webex, or GoTo from a link, talks live, and can read chat and screenshare.",
    title: "Meeting bot",
  },
  {
    detail: "Slack, Telegram, WhatsApp, iMessage",
    text: "The owner talks to Yed from a linked channel. Those channels are the owner's link, not a customer inbox.",
    title: "Channels",
  },
  {
    detail: "Composio",
    text: "Gmail, Outlook, calendars, CRMs, and accounting apps connect through Composio. Tools are searched when a task needs them.",
    title: "Connected apps",
  },
  {
    detail: "Cycles over days",
    text: "A mission takes a goal, plans steps, and works them in cycles until the goal is done, the owner stops it, or the cycle limit is reached.",
    title: "Missions",
  },
  {
    detail: `${RECIPE_COUNT} recipes`,
    text: "Recipes are ready-to-run workflows. Each one can run on a schedule or start from a connected-app trigger.",
    title: "Recipes",
  },
  {
    detail: "Files, facts, knowledge",
    text: "Memory files, business memory, and the knowledge base keep standing facts, prices, hours, and policies.",
    title: "Memory",
  },
  {
    detail: "Always ask, Approve for me, Auto",
    text: "One approval mode per business. Always ask waits. Approve for me lets Jev approve a routine gated action. Auto runs gated actions when the injection guard is clear.",
    title: "Approval modes",
  },
  {
    detail: "Jev",
    text: "Jev routes skills, triages inbound events, checks for prompt injection, and, in Approve for me, judges whether a gated action may run.",
    title: "Decisions",
  },
];

const outcomes = [
  {
    text: "Calls, mail, and meetings become tasks, plans, or calendar entries, so the next step is written down.",
    title: "Nothing slips",
  },
  {
    text: "Follow-ups after calls and meetings create commitments, chase checks, and recap drafts without waiting for someone to remember.",
    title: "Follow-ups happen on their own",
  },
  {
    text: "The daily check and owner notices fire when something needs a decision. Routine work stays off the owner's phone.",
    title: "You only get pinged for decisions",
  },
];

export function ProductPage() {
  return (
    <main className="yed-product" id="top">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <section
          aria-labelledby="product-title"
          className="grid gap-10 pt-14 pb-12 md:grid-cols-[1.25fr_0.75fr] md:items-end md:pt-24 md:pb-16"
        >
          <div>
            <p className="yed-eyebrow yed-enter">How Yed works</p>
            <h1
              className="yed-display yed-enter mt-7 text-balance text-[3rem] leading-[0.98] sm:text-7xl lg:text-[5.25rem]"
              id="product-title"
              style={{ "--yed-delay": "90ms" } as CSSProperties}
            >
              The operating loop{" "}
              <em className="text-secondary-foreground">
                a business can actually run.
              </em>
            </h1>
          </div>
          <div
            className="yed-enter md:pb-3"
            style={{ "--yed-delay": "200ms" } as CSSProperties}
          >
            <p className="text-pretty text-base leading-relaxed text-secondary-foreground sm:text-lg">
              Yed captures the day's signals, writes the next step down, does
              the safe work, and asks before payments, deletions, calls,
              meetings, and outbound sends.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className="yed-btn yed-btn-primary" href="/register">
                Get started
                <ArrowUpRightIcon aria-hidden="true" size={15} />
              </Link>
              <Link className="yed-btn yed-btn-ghost" href="/use-cases">
                See use cases
              </Link>
            </div>
          </div>
        </section>

        <nav
          aria-label="On this page"
          className="yed-enter flex flex-wrap gap-x-6 gap-y-2 border-y py-4 text-sm text-secondary-foreground"
          style={{ ...lineStyle, "--yed-delay": "300ms" } as CSSProperties}
        >
          {[
            ["#loop", "Operating loop"],
            ["#runs-on", "What Yed runs on"],
            ["#outcomes", "Outcomes"],
            ["#control", "Control"],
          ].map(([href, label]) => (
            <a
              className="transition-colors duration-300 hover:text-foreground"
              href={href}
              key={href}
            >
              {label}
            </a>
          ))}
        </nav>

        <section aria-labelledby="loop-title" className="mt-16" id="loop">
          <p className="yed-eyebrow">The operating loop</p>
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="loop-title"
          >
            From the first ring to the evening report.
          </h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-2">
            {loop.map((item, index) => (
              <li
                className="yed-card rounded-2xl border p-6"
                key={item.title}
                style={panelStyle}
              >
                <p
                  className="yed-display text-2xl"
                  style={{ color: "var(--yed-aluminum)" }}
                >
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-4 text-lg font-medium tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                  {item.text}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="runs-on-title"
          className="mt-24 md:mt-32"
          id="runs-on"
        >
          <p className="yed-eyebrow">What Yed runs on</p>
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="runs-on-title"
          >
            One teammate across the line, the inbox, and the clock.
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {runsOn.map((item) => (
              <li
                className="yed-card flex flex-col rounded-2xl border p-6"
                key={item.title}
                style={panelStyle}
              >
                <h3 className="text-lg font-medium tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                  {item.text}
                </p>
                <p
                  className="mt-auto border-t pt-4 text-[0.7rem] font-medium tracking-[0.14em] text-secondary-foreground uppercase"
                  style={{ ...lineStyle, marginTop: "1.5rem" }}
                >
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-24 grid gap-8 md:mt-32 md:grid-cols-2 md:items-center">
          <figure
            className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] border"
            style={lineStyle}
          >
            <Image
              alt="A black desk phone and headphones on a linen cloth."
              className="object-cover"
              fill
              sizes="(max-width: 768px) 100vw, 560px"
              src="/product/voice.jpg"
            />
          </figure>
          <div>
            <p className="yed-eyebrow">Calls and meetings</p>
            <h2 className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl">
              Conversations become work.
            </h2>
            <p className="mt-5 max-w-lg leading-relaxed text-secondary-foreground">
              After a call or meeting, follow-up stores the summary and
              commitments, creates tasks, and drafts a recap only to a verified
              contact. Phone numbers are US and Canada only.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="outcomes-title"
          className="mt-24 md:mt-32"
          id="outcomes"
        >
          <p className="yed-eyebrow">What changes for the business</p>
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="outcomes-title"
          >
            The gaps close without a new system of record.
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {outcomes.map((item) => (
              <li
                className="rounded-2xl border p-6"
                key={item.title}
                style={panelStyle}
              >
                <h3 className="text-lg font-medium tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                  {item.text}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-8">
            <Link
              className="text-sm underline underline-offset-4"
              href="/use-cases"
            >
              See how this looks in ten kinds of business
            </Link>
          </p>
        </section>

        <section
          aria-labelledby="control-title"
          className="yed-invert mt-24 rounded-[2rem] p-7 md:mt-32 md:p-14"
          id="control"
        >
          <p className="yed-eyebrow" style={{ color: "var(--yed-aluminum)" }}>
            You stay in control
          </p>
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-4xl leading-[1.02] sm:text-5xl"
            id="control-title"
          >
            Approval modes decide what waits.
          </h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              "Always ask: payments, deletions, calls, meeting joins, and outbound sends wait for the owner.",
              "Approve for me: Jev may approve a routine gated action. Critical money, deletion, auth, and legal actions still ask.",
              "Auto: gated actions run when the injection guard is clear. An uncertain check holds them.",
            ].map((text) => (
              <li
                className="flex items-start gap-3 text-sm leading-relaxed text-[#d4d4d8]"
                key={text}
              >
                <CheckIcon
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#f4f3ef]"
                  size={15}
                />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="product-cta-title"
          className="mt-24 mb-16 flex flex-col items-center border-t pt-16 text-center md:mt-32 md:mb-20"
          style={lineStyle}
        >
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-5xl leading-[0.98] sm:text-7xl"
            id="product-cta-title"
          >
            Give the business a teammate that follows through.
          </h2>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link className="yed-btn yed-btn-primary" href="/register">
              Create your account{" "}
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link className="yed-btn yed-btn-ghost" href="/use-cases">
              Browse use cases
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
