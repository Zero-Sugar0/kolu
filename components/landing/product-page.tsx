import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

const lineStyle: CSSProperties = { borderColor: "var(--yed-line)" };
const panelStyle: CSSProperties = {
  background: "var(--yed-surface)",
  borderColor: "var(--yed-line)",
};

const chapters = [
  {
    description:
      "Each business number is handled by an agent you configure with your greeting, your rules, and your hours. A caller can book a visit, leave a message for your team, or be handed to you. Every call is recorded in your history, and you get a notice straight away.",
    eyebrow: "Calls",
    image: "/product/voice.jpg",
    imageAlt: "A black desk phone and headphones on a linen cloth.",
    points: [
      "Answer inbound calls, and place outbound calls once you approve them",
      "A caller can book a visit, leave a message, or be handed to you",
      "Review call activity and transcripts in your history",
    ],
    title: "Every call gets answered.",
  },
  {
    description:
      "Yed joins Zoom, Google Meet, Microsoft Teams, Webex, or GoTo Meeting when you ask it to. It follows the discussion, posts links and agreed next steps in the chat, and creates the tasks, so the follow-up doesn't depend on someone remembering it.",
    eyebrow: "Meetings",
    image: "/product/meetings.jpg",
    imageAlt: "An open laptop at the end of a long, empty meeting table.",
    points: [
      "Join a meeting from its link, when you ask",
      "Post links and agreed next steps in the chat",
      "Create the tasks that come out of the meeting",
    ],
    title: "Meetings turn into action.",
  },
  {
    description:
      "Give Yed a goal and a rhythm, such as a weekly lead check. It runs each cycle, works through the plan, and marks each step as it completes it. Missions can keep going toward a goal over hours, days, or up to 30 days. You can pause, resume, or stop at any time.",
    eyebrow: "Missions",
    image: "/product/missions.jpg",
    imageAlt:
      "A row of cream cards stretching into the distance on a dark desk.",
    points: [
      "Turn a goal into a plan of steps",
      "Run each cycle and mark each step as it completes",
      "Pause, resume, or stop a mission whenever you like",
    ],
    title: "Work finishes on schedule.",
  },
];

const breadth = [
  {
    detail: "2,500+ tools",
    text: "Yed connects to tools including Gmail, Slack, GitHub, Trello, Asana, Klaviyo, Mailchimp, Twilio and Telegram. It doesn't just tell you what needs doing. It can send the follow-up, update the record, file the task, reply in the thread, and report back.",
    title: "It acts across your tools.",
  },
  {
    detail: "54+ apps",
    text: "A new email arrives. A Slack reaction goes up on an urgent thread. A spreadsheet changes. A calendar event moves. Each one can trigger a step you've set, so the work starts the moment the event happens.",
    title: "It reacts while you sleep.",
  },
  {
    detail: "Knowledge and history",
    text: "Yed keeps your knowledge base, your prices, your policies, your customers' history and your standing decisions. A new hire can ask Yed how you handle a refund and get the answer you'd give.",
    title: "It remembers.",
  },
  {
    detail: "Reach and Forge · 8,600+ endpoints",
    text: "Yed searches people, companies, contact details, search data and buying signals, so your team stops hunting across a dozen websites.",
    title: "It finds and checks information.",
  },
  {
    detail: "Live web research",
    text: "Yed can search the live web, inspect pages, compare competitors, and gather evidence from several sources, moving through real websites rather than returning a list of links.",
    title: "It researches the web.",
  },
  {
    detail: "Ready-to-run workflows",
    text: "Recipes are proven workflows, ready to run: a weekly customer health digest, a low-stock alert, an onboarding checklist, a payment reconciliation. Run one today, or schedule it to run every morning.",
    title: "It follows a playbook.",
  },
  {
    detail: "iMessage, Slack, Telegram, WhatsApp",
    text: "You don't have to keep the Yed app open. Continue the conversation from the messaging apps you already use, with the same business context.",
    title: "It meets you where you talk.",
  },
  {
    detail: "You approve first",
    text: "Yed asks you first before it sends a message or changes data in a connected app, unless you've approved that kind of action.",
    title: "It asks before it acts.",
  },
];

const useCases = [
  {
    name: "Salons and barbers",
    text: "Reminds clients to rebook before they drift away, confirms tomorrow's appointments, asks for a Google review after a good visit, and tracks gift cards and packages. When a client calls at 8pm to book, Yed books them in.",
  },
  {
    name: "Owners who run everything",
    text: "A morning brief: what came in overnight, which calls were taken, which leads replied, which invoices are late, and what needs your decision.",
  },
  {
    name: "Clinics and healthcare practices",
    text: "Appointment reminders, after-hours calls, intake follow-ups and waitlist management, so front-desk time goes to patients in the room. Before anything touches patient data, your team approves it.",
  },
  {
    name: "Hospitals and larger healthcare operations",
    text: "Onboarding new staff and their access, tracking certifications and training renewals, following up on supplier orders, and writing the summaries that management meetings need.",
  },
  {
    name: "Restaurants",
    text: "Watches stock and flags what will run out, drafts reorders for your approval, reconciles card payouts against the bank, answers the phone during service, and follows up with the party who booked but didn't arrive.",
  },
  {
    name: "Contractors and construction",
    text: "Turns site notes and photos into a quote draft, follows up quotes that haven't been answered, schedules crews against jobs and locations, and chases unpaid invoices politely and on time.",
  },
  {
    name: "Agencies and creators",
    text: "Plans content, drafts replies to comments in your voice, tracks sponsorship enquiries, sends invoices after a post goes live, and keeps the reporting current.",
  },
  {
    name: "Writers and publishers",
    text: "Plans a book launch from the publication date, tracks submissions and follow-ups, pulls reader feedback into themes, and checks royalty statements against the sales records.",
  },
  {
    name: "Sales teams",
    text: "Sorts new enquiries by fit, prepares a one-page brief before every call, flags deals that have gone quiet, and starts renewal conversations ninety days before a contract ends.",
  },
];

const controls = [
  "Payments, binding commitments, and deletions always wait for your approval.",
  "Outbound calls only go out when you say yes, inside your calling hours, and never to anyone on your do-not-call list.",
  "You decide which apps each agent can use, and it only acts on details you've agreed to.",
  "Account credentials are stored encrypted, and requests between our services are signed.",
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
              Not another assistant.{" "}
              <em className="text-secondary-foreground">
                A teammate that follows through.
              </em>
            </h1>
          </div>
          <div
            className="yed-enter md:pb-3"
            style={{ "--yed-delay": "200ms" } as CSSProperties}
          >
            <p className="text-pretty text-base leading-relaxed text-secondary-foreground sm:text-lg">
              Yed is the teammate your business has been missing. It answers
              your phone, joins your meetings, and keeps the work moving after
              the call ends, so nothing slips while you&apos;re with a client.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className="yed-btn yed-btn-primary" href="/register">
                Get started
                <ArrowUpRightIcon aria-hidden="true" size={15} />
              </Link>
              <Link className="yed-btn yed-btn-ghost" href="/pricing">
                See pricing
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
            ["#calls", "Calls"],
            ["#meetings", "Meetings"],
            ["#missions", "Missions"],
            ["#breadth", "Everything Yed can do"],
            ["#businesses", "Who it helps"],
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

        <section aria-label="Calls, meetings and missions" className="mt-4">
          {chapters.map((chapter, index) => (
            <article
              className="yed-reveal grid gap-8 border-b py-14 md:grid-cols-2 md:items-center md:gap-16 md:py-20"
              id={chapter.eyebrow.toLowerCase()}
              key={chapter.eyebrow}
              style={lineStyle}
            >
              <div className={index % 2 === 1 ? "md:order-2" : ""}>
                <p className="yed-eyebrow">
                  0{index + 1} · {chapter.eyebrow}
                </p>
                <h2 className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl">
                  {chapter.title}
                </h2>
                <p className="mt-5 max-w-lg text-pretty leading-relaxed text-secondary-foreground">
                  {chapter.description}
                </p>
                <ul className="mt-7 grid gap-3 text-sm">
                  {chapter.points.map((point) => (
                    <li className="flex items-start gap-3" key={point}>
                      <CheckIcon
                        aria-hidden="true"
                        className="mt-0.5 shrink-0"
                        size={15}
                        strokeWidth={1.8}
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <figure
                className={
                  index % 2 === 1
                    ? "relative aspect-[4/3] overflow-hidden rounded-[1.5rem] border md:order-1"
                    : "relative aspect-[4/3] overflow-hidden rounded-[1.5rem] border"
                }
                style={lineStyle}
              >
                <Image
                  alt={chapter.imageAlt}
                  className="object-cover grayscale-[30%] transition-transform duration-700 ease-out hover:scale-[1.03]"
                  fill
                  sizes="(max-width: 768px) 100vw, 560px"
                  src={chapter.image}
                />
              </figure>
            </article>
          ))}
        </section>

        <section
          aria-labelledby="breadth-title"
          className="mt-24 md:mt-32"
          id="breadth"
        >
          <div className="yed-reveal grid gap-6 md:grid-cols-2 md:items-end">
            <div>
              <p className="yed-eyebrow">The breadth of Yed</p>
              <h2
                className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-6xl"
                id="breadth-title"
              >
                It keeps working{" "}
                <em className="text-secondary-foreground">
                  when you&apos;ve stopped.
                </em>
              </h2>
            </div>
            <p className="max-w-md text-pretty leading-relaxed text-secondary-foreground md:justify-self-end">
              Most businesses don&apos;t lose money because they lack effort.
              They lose it in the gaps: the call nobody answered, the email
              unread for two days, the meeting nobody wrote up. Yed closes those
              gaps across the tools you already use.
            </p>
          </div>

          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {breadth.map((item, index) => (
              <li
                className="yed-card yed-reveal flex flex-col rounded-2xl border p-6"
                key={item.title}
                style={panelStyle}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className="yed-display text-2xl"
                    style={{ color: "var(--yed-aluminum)" }}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-6 text-lg font-medium tracking-tight">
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

        <section
          aria-labelledby="businesses-title"
          className="mt-24 md:mt-32"
          id="businesses"
        >
          <div className="yed-reveal max-w-2xl">
            <p className="yed-eyebrow">How it helps your business</p>
            <h2
              className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-6xl"
              id="businesses-title"
            >
              Built around the way{" "}
              <em className="text-secondary-foreground">your business runs.</em>
            </h2>
          </div>
          <ul
            className="mt-12 grid border-t md:grid-cols-2 md:gap-x-14"
            style={lineStyle}
          >
            {useCases.map((item, index) => (
              <li
                className="yed-reveal grid grid-cols-[2.5rem_1fr] gap-4 border-b py-7"
                key={item.name}
                style={lineStyle}
              >
                <span
                  className="yed-display pt-0.5 text-lg"
                  style={{ color: "var(--yed-aluminum)" }}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg font-medium tracking-tight">
                    {item.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="control-title"
          className="yed-invert yed-reveal mt-24 rounded-[2rem] p-7 md:mt-32 md:p-14"
          id="control"
        >
          <div className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
            <div>
              <p
                className="yed-eyebrow"
                style={{ color: "var(--yed-aluminum)" }}
              >
                You stay in control
              </p>
              <h2
                className="yed-display mt-6 text-balance text-4xl leading-[1.02] sm:text-5xl"
                id="control-title"
              >
                Powerful actions.{" "}
                <em style={{ color: "var(--yed-aluminum)" }}>
                  Your accounts. Your decisions.
                </em>
              </h2>
            </div>
            <ul>
              {controls.map((text) => (
                <li
                  className="flex items-start gap-3 border-t py-5 text-sm leading-relaxed text-[#d4d4d8] first:border-t-0 first:pt-0"
                  key={text}
                  style={{ borderColor: "var(--yed-graphite)" }}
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
          </div>
        </section>

        <section
          aria-labelledby="different-title"
          className="yed-reveal mt-24 grid gap-8 md:mt-32 md:grid-cols-[0.8fr_1.2fr] md:gap-16"
        >
          <p className="yed-eyebrow self-start">Why it&apos;s different</p>
          <div>
            <h2 className="sr-only" id="different-title">
              Why Yed is different
            </h2>
            <p className="yed-display text-balance text-3xl leading-[1.15] sm:text-4xl">
              Most tools do one thing. Yed does the work across them, runs it on
              a schedule or in response to an event, remembers what happened,
              and asks before it changes anything that matters.
            </p>
            <p className="mt-6 max-w-xl leading-relaxed text-secondary-foreground">
              It&apos;s the difference between software you have to operate and
              a teammate who operates with you.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="product-cta-title"
          className="mt-24 mb-16 flex flex-col items-center border-t pt-16 text-center md:mt-32 md:mb-20"
          style={lineStyle}
        >
          <p className="yed-eyebrow">Ready when you are</p>
          <h2
            className="yed-display mt-6 max-w-3xl text-balance text-5xl leading-[0.98] sm:text-7xl"
            id="product-cta-title"
          >
            Give your business a teammate{" "}
            <em className="text-secondary-foreground">that follows through.</em>
          </h2>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link className="yed-btn yed-btn-primary" href="/register">
              Create your account{" "}
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link className="yed-btn yed-btn-ghost" href="/">
              Back to home
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
