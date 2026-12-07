import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AudioLinesIcon,
  BotIcon,
  BriefcaseBusinessIcon,
  CalendarDaysIcon,
  CheckIcon,
  Globe2Icon,
  KeyRoundIcon,
  MessageSquareTextIcon,
  SearchIcon,
  ShieldCheckIcon,
  WorkflowIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const productAreas = [
  {
    description:
      "Kolu can search the live web, inspect pages, compare competitors, research products and pricing, and gather evidence from multiple sources. It can move through real websites, not just return a list of links.",
    detail: "LIVE WEB ACCESS",
    eyebrow: "01 / RESEARCH",
    icon: Globe2Icon,
    points: [
      "Research markets, competitors and pricing",
      "Navigate pages, forms and multi-step web flows",
      "Collect findings and turn them into useful reports",
    ],
    title: "A browser that can do more than look.",
  },
  {
    description:
      "Connect the accounts Kolu needs. Credentials stay in a user-scoped vault, and the agent can use saved access to sign in and complete work without asking you to paste passwords into a conversation.",
    detail: "PRIVATE BY ACCOUNT",
    eyebrow: "02 / ACCOUNT ACCESS",
    icon: ShieldCheckIcon,
    points: [
      "Keep saved logins separate for each account",
      "Use secure handoff when a person needs to take control",
      "Keep sensitive actions behind clear user approval",
    ],
    title: "Your accounts, accessed securely.",
  },
  {
    description:
      "Kolu can work across more than 2,100 tools and 4,300+ endpoints. That means it can move beyond recommendations to update systems, coordinate workflows, retrieve information and carry out tasks in the services your business already uses.",
    detail: "2,100+ TOOLS · 4,300+ ENDPOINTS",
    eyebrow: "03 / BUSINESS ACTIONS",
    icon: BriefcaseBusinessIcon,
    points: [
      "Work across sales, marketing, operations and support",
      "Create, update and retrieve records in connected tools",
      "Chain actions across services to complete a larger task",
    ],
    title: "Turn instructions into work across your apps.",
  },
  {
    description:
      "Kolu can research search demand, keyword opportunities, backlinks, search results and competitor signals. It can gather information from the wider web and turn it into a clearer view of where your business can improve its visibility.",
    detail: "SEO & MARKET INTELLIGENCE",
    eyebrow: "04 / SEARCH & GROWTH",
    icon: SearchIcon,
    points: [
      "Explore keyword demand and search opportunities",
      "Research competitors and their search presence",
      "Review backlink and web signals to inform strategy",
    ],
    title: "Find the signals behind your next growth move.",
  },
  {
    description:
      "You do not have to keep the Kolu app open. Continue the conversation from iMessage, Slack, Telegram and WhatsApp, and bring tasks to your teammate wherever business conversations happen.",
    detail: "MESSAGING, CONNECTED",
    eyebrow: "05 / EVERYDAY CHANNELS",
    icon: MessageSquareTextIcon,
    points: [
      "Start or continue work from supported messaging channels",
      "Send instructions and receive useful updates",
      "Keep the same business context close across conversations",
    ],
    title: "Talk to Kolu from the channels you already use.",
  },
  {
    description:
      "Kolu can join live meetings on Google Meet, Zoom, Webex and more. It can follow the discussion, participate as an AI attendee, share relevant input and help turn what was discussed into clear next steps.",
    detail: "MEETINGS THAT MOVE WORK FORWARD",
    eyebrow: "06 / LIVE MEETINGS",
    icon: CalendarDaysIcon,
    points: [
      "Join a meeting from its link",
      "Follow the live conversation and transcript",
      "Carry decisions and follow-ups into the work",
    ],
    title: "Bring a capable teammate into the room.",
  },
  {
    description:
      "Set up a voice agent for your business to answer inbound calls, or have Kolu place outbound calls for an approved purpose. Calls can follow your business brief, capture what matters and make the outcome available to you.",
    detail: "A VOICE FOR YOUR BUSINESS",
    eyebrow: "07 / VOICE",
    icon: AudioLinesIcon,
    points: [
      "Answer inbound calls through your business number",
      "Place outbound calls after explicit confirmation",
      "Review call activity and transcripts",
    ],
    title: "Handle business calls, inbound and outbound.",
  },
  {
    description:
      "A mission turns a broad outcome into work that can continue beyond one chat session. Kolu can plan steps, take action, check progress and resume on a schedule—running for hours or days while you focus elsewhere.",
    detail: "PERSISTENT WORK, WITH YOU IN CONTROL",
    eyebrow: "08 / MISSIONS",
    icon: WorkflowIcon,
    points: [
      "Break goals into actionable steps",
      "Continue through scheduled cycles and check-ins",
      "Pause, resume, adjust or stop a mission when needed",
    ],
    title: "Give Kolu a goal. Let the work keep moving.",
  },
];

export function ProductPage() {
  return (
    <main className="kolu-product" id="top">
      <div className="landing-container">
        <header className="landing-header">
          <Link aria-label="Kolu home" className="landing-brand" href="/">
            <Image alt="" height={34} src="/kolu-logo.png" width={34} />
            <span>Kolu</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link
              aria-current="page"
              className="landing-nav-link"
              href="/product"
            >
              Product
            </Link>
            <Link className="landing-nav-link" href="/pricing">
              Pricing
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Get started <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </nav>
        </header>

        <section aria-labelledby="product-title" className="product-hero">
          <p className="landing-eyebrow font-mono">THE KOLU BUSINESS AGENT</p>
          <h1 className="text-balance" id="product-title">
            Not another assistant. A teammate that gets things moving.
          </h1>
          <p>
            Kolu brings research, business tools, conversations and long-running
            execution together—so you can delegate the work, not just ask about
            it. Built for business owners, founders, managers and solo
            entrepreneurs.
          </p>
          <div className="product-hero-actions">
            <Link className="landing-nav-cta" href="/register">
              Put Kolu to work <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
            <Link className="product-text-link" href="/pricing">
              Explore plans <ArrowRightIcon aria-hidden="true" size={15} />
            </Link>
          </div>
          <section aria-label="Kolu platform scale" className="product-proof">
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
        </section>

        <section
          aria-label="Kolu product capabilities"
          className="product-area-list"
        >
          {productAreas.map(
            (
              { eyebrow, icon: Icon, title, description, points, detail },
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
                  <div className="product-visual-topline">
                    <span className="product-visual-icon">
                      <Icon aria-hidden="true" size={22} strokeWidth={1.6} />
                    </span>
                    <span className="font-mono">{detail}</span>
                  </div>
                  <div aria-hidden="true" className="product-visual-orbit">
                    <span className="product-orbit-ring product-orbit-ring-outer" />
                    <span className="product-orbit-ring product-orbit-ring-inner" />
                    <span className="product-orbit-core">
                      <Image
                        alt=""
                        height={62}
                        src="/kolu-logo.png"
                        width={62}
                      />
                    </span>
                    <span className="product-orbit-node product-orbit-node-one">
                      <Icon size={17} />
                    </span>
                    <span className="product-orbit-node product-orbit-node-two">
                      <CheckIcon size={15} />
                    </span>
                    <span className="product-orbit-node product-orbit-node-three">
                      <BotIcon size={16} />
                    </span>
                  </div>
                  <p className="product-visual-caption">
                    One connected teammate. Work that moves forward.
                  </p>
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
              Kolu works within the access you provide. Sensitive actions can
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

        <footer className="landing-footer">
          <div className="landing-footer-main">
            <Link aria-label="Kolu home" className="landing-brand" href="/">
              <Image alt="" height={32} src="/kolu-logo.png" width={32} />
              <span>Kolu</span>
            </Link>
            <p className="landing-footer-tagline">
              Your business teammate—ready to research, act and follow through.
            </p>
            <nav aria-label="Footer navigation" className="landing-footer-nav">
              <Link href="/">Home</Link>
              <Link href="/product">Product</Link>
              <Link href="/pricing">Pricing</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          </div>
          <div className="landing-footer-meta font-mono">
            <span>© 2026 Kolu</span>
            <Link href="#top">Back to top</Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
