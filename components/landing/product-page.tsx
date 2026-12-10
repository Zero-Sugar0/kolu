import { ArrowUpRightIcon, CheckIcon, KeyRoundIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const productAreas = [
  {
    description:
      "Yed can search the live web, inspect pages, compare competitors, research products and pricing, and gather evidence from multiple sources. It can move through real websites, not just return a list of links.",
    detail: "LIVE WEB ACCESS",
    eyebrow: "01 / RESEARCH",
    image: "/product/research.jpg",
    imageAlt: "A laptop on a quiet desk, open to a page of research.",
    points: [
      "Research markets, competitors and pricing",
      "Navigate pages, forms and multi-step web flows",
      "Collect findings and turn them into useful reports",
    ],
    title: "A browser that can do more than look.",
  },
  {
    description:
      "Connect the accounts Yed needs. Credentials stay in a user-scoped vault, and the agent can use saved access to sign in and complete work without asking you to paste passwords into a conversation.",
    detail: "PRIVATE BY ACCOUNT",
    eyebrow: "02 / ACCOUNT ACCESS",
    image: "/product/accounts.jpg",
    imageAlt: "A key, a black card, and a sealed envelope on a desk.",
    points: [
      "Keep saved logins separate for each account",
      "Use secure handoff when a person needs to take control",
      "Keep sensitive actions behind clear user approval",
    ],
    title: "Your accounts, accessed securely.",
  },
  {
    description:
      "Yed can work across more than 2,100 tools and 4,300+ endpoints. That means it can move beyond recommendations to update systems, coordinate workflows, retrieve information and carry out tasks in the services your business already uses.",
    detail: "2,100+ TOOLS · 4,300+ ENDPOINTS",
    eyebrow: "03 / BUSINESS ACTIONS",
    image: "/product/actions.jpg",
    imageAlt: "Black folders and cream cards laid out as a sequence of work.",
    points: [
      "Work across sales, marketing, operations and support",
      "Create, update and retrieve records in connected tools",
      "Chain actions across services to complete a larger task",
    ],
    title: "Turn instructions into work across your apps.",
  },
  {
    description:
      "Yed can research search demand, keyword opportunities, backlinks, search results and competitor signals. It can gather information from the wider web and turn it into a clearer view of where your business can improve its visibility.",
    detail: "SEO & MARKET INTELLIGENCE",
    eyebrow: "04 / SEARCH & GROWTH",
    image: "/product/search.jpg",
    imageAlt: "A rising ink chart on paper, with a magnifying glass beside it.",
    points: [
      "Explore keyword demand and search opportunities",
      "Research competitors and their search presence",
      "Review backlink and web signals to inform strategy",
    ],
    title: "Find the signals behind your next growth move.",
  },
  {
    description:
      "You do not have to keep the Yed app open. Continue the conversation from iMessage, Slack, Telegram and WhatsApp, and bring tasks to your teammate wherever business conversations happen.",
    detail: "MESSAGING, CONNECTED",
    eyebrow: "05 / EVERYDAY CHANNELS",
    image: "/product/channels.jpg",
    imageAlt:
      "A phone and a laptop on a cream table, with a folded note between them.",
    points: [
      "Start or continue work from supported messaging channels",
      "Send instructions and receive useful updates",
      "Keep the same business context close across conversations",
    ],
    title: "Talk to Yed from the channels you already use.",
  },
  {
    description:
      "Yed can join live meetings on Google Meet, Zoom, Webex and more. It can follow the discussion, participate as an AI attendee, share relevant input and help turn what was discussed into clear next steps.",
    detail: "MEETINGS THAT MOVE WORK FORWARD",
    eyebrow: "06 / LIVE MEETINGS",
    image: "/product/meetings.jpg",
    imageAlt: "An open laptop at the end of a long, empty meeting table.",
    points: [
      "Join a meeting from its link",
      "Follow the live conversation and transcript",
      "Carry decisions and follow-ups into the work",
    ],
    title: "Bring a capable teammate into the room.",
  },
  {
    description:
      "Set up a voice agent for your business to answer inbound calls, or have Yed place outbound calls for an approved purpose. Calls can follow your business brief, capture what matters and make the outcome available to you.",
    detail: "A VOICE FOR YOUR BUSINESS",
    eyebrow: "07 / VOICE",
    image: "/product/voice.jpg",
    imageAlt: "A black desk phone and headphones on a linen cloth.",
    points: [
      "Answer inbound calls through your business number",
      "Place outbound calls after explicit confirmation",
      "Review call activity and transcripts",
    ],
    title: "Handle business calls, inbound and outbound.",
  },
  {
    description:
      "A mission turns a broad outcome into work that can continue beyond one chat session. Yed can plan steps, take action, check progress and resume on a schedule—running for hours or days while you focus elsewhere.",
    detail: "PERSISTENT WORK, WITH YOU IN CONTROL",
    eyebrow: "08 / MISSIONS",
    image: "/product/missions.jpg",
    imageAlt:
      "A row of cream cards stretching into the distance on a dark desk.",
    points: [
      "Break goals into actionable steps",
      "Continue through scheduled cycles and check-ins",
      "Pause, resume, adjust or stop a mission when needed",
    ],
    title: "Give Yed a goal. Let the work keep moving.",
  },
];

export function ProductPage() {
  return (
    <main className="yed-product" id="top">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <section
          aria-labelledby="product-title"
          className="flex flex-col items-center pt-12 pb-14 text-center md:pt-20"
        >
          <p className="mb-5 font-mono text-secondary-foreground text-xs uppercase tracking-wide">
            The Yed business agent
          </p>
          <h1
            className="font-display text-balance text-5xl leading-[0.98] tracking-tight sm:text-7xl md:text-8xl"
            id="product-title"
          >
            Not another assistant.
            <span className="block text-muted-foreground">
              A teammate that gets things moving.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base text-secondary-foreground leading-relaxed sm:text-lg">
            Yed brings research, business tools, conversations and long-running
            execution together—so you can delegate the work, not just ask about
            it. Built for business owners, founders, managers and solo
            entrepreneurs.
          </p>
          <div className="mt-9 flex flex-row flex-wrap items-center justify-center gap-3">
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 font-medium text-background text-sm transition-opacity hover:opacity-90"
              href="/register"
            >
              Get started
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-6 font-medium text-sm transition-colors hover:bg-accent"
              href="/pricing"
            >
              See pricing
            </Link>
          </div>
        </section>

        <section aria-label="Yed platform scale" className="product-proof">
          <div>
            <strong>2,100+</strong>
            <span>business tools</span>
          </div>
          <div>
            <strong>4,300+</strong>
            <span>action endpoints</span>
          </div>
          <div>
            <strong>One agent</strong>
            <span>across your workflow</span>
          </div>
        </section>

        <section
          aria-label="Yed product capabilities"
          className="product-area-list"
        >
          {productAreas.map(
            (
              { eyebrow, image, imageAlt, title, description, points, detail },
              index
            ) => (
              <article
                className={`product-area product-area-${index % 2 === 1 ? "reverse" : "forward"}`}
                key={eyebrow}
              >
                <div className="product-area-copy">
                  <p className="landing-eyebrow font-mono">{eyebrow}</p>
                  <h2>{title}</h2>
                  <p className="product-area-description">{description}</p>
                  <ul>
                    {points.map((point) => (
                      <li key={point}>
                        <CheckIcon aria-hidden="true" size={15} />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="product-area-visual">
                  <Image
                    alt={imageAlt}
                    className="product-area-photo"
                    height={934}
                    src={image}
                    width={1400}
                  />
                  <p className="product-visual-caption font-mono">{detail}</p>
                </div>
              </article>
            )
          )}
        </section>

        <section className="product-control-band">
          <div className="product-control-icon">
            <KeyRoundIcon aria-hidden="true" size={21} />
          </div>
          <div>
            <p className="landing-eyebrow font-mono">CAPABILITY WITH CONTROL</p>
            <h2>Powerful actions. Your accounts. Your decisions.</h2>
            <p>
              Yed works within the access you provide. Sensitive actions can
              require your approval, and you stay in control of connected
              accounts, calls and ongoing missions.
            </p>
          </div>
        </section>

        <section className="product-final-cta">
          <p className="landing-eyebrow font-mono">READY WHEN YOU ARE</p>
          <h2>Give your business a teammate that follows through.</h2>
          <div className="product-hero-actions">
            <Link className="landing-nav-cta" href="/register">
              Create your account{" "}
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link className="product-text-link" href="/">
              Back to home
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
