import {
  AudioLinesIcon,
  CalendarClockIcon,
  CompassIcon,
  Globe2Icon,
  ListChecksIcon,
  MessageSquareTextIcon,
  ScanSearchIcon,
  ShieldCheckIcon,
  WorkflowIcon,
} from "lucide-react";

const capabilities = [
  {
    description:
      "Search the live web, inspect sites, compare competitors and research markets. When an account is connected, Kolu can sign in through its secure vault and work inside the site on your behalf.",
    icon: Globe2Icon,
    label: "Built-in browser",
    mark: "WEB / 01",
    title: "Research without the tab juggling.",
  },
  {
    description:
      "Handle inbound calls and place approved outbound calls, follow a business brief, capture outcomes and keep the owner informed.",
    icon: AudioLinesIcon,
    label: "Voice calls",
    mark: "VOICE / 02",
    title: "Make the conversation happen.",
  },
  {
    description:
      "Bring Kolu into Google Meet, Zoom, Webex and other supported meetings to follow the conversation, contribute and turn decisions into follow-through.",
    icon: CalendarClockIcon,
    label: "Live meetings",
    mark: "MEET / 03",
    title: "A teammate in the room.",
  },
  {
    description:
      "Give Kolu an outcome to work toward. Missions can keep running for hours or days, checking progress and continuing toward the goal.",
    icon: ListChecksIcon,
    label: "Long-running missions",
    mark: "MISSION / 04",
    title: "Keep going until the goal is done.",
  },
  {
    description:
      "Reach more than 2,100 connected tools and 4,300+ action endpoints to update business systems, coordinate workflows and get work done across your apps.",
    icon: ScanSearchIcon,
    label: "Leads & enrichment",
    mark: "SIGNALS / 05",
    title: "Find the right people. Learn what matters.",
  },
  {
    description:
      "Research keyword demand, search results, backlinks and competitor signals to uncover opportunities and turn them into a practical growth plan.",
    icon: CompassIcon,
    label: "SEO research",
    mark: "SEARCH / 06",
    title: "See where your business can grow.",
  },
  {
    description:
      "Message Kolu from iMessage, Slack, Telegram and WhatsApp. Keep work moving from the conversations your team already uses.",
    icon: MessageSquareTextIcon,
    label: "Work from your channels",
    mark: "CHANNELS / 07",
    title: "Your teammate is where you are.",
  },
  {
    description:
      "Keep account credentials in a user-scoped vault. Kolu can use saved access to complete work without asking you to paste passwords into chat.",
    icon: ShieldCheckIcon,
    label: "Secure account access",
    mark: "VAULT / 08",
    title: "Access without exposing credentials.",
  },
  {
    description:
      "Turn an outcome into a mission that can plan, act, check progress and continue for hours or days, with controls to pause, resume or stop.",
    icon: WorkflowIcon,
    label: "Persistent execution",
    mark: "MISSIONS / 09",
    title: "Work that carries on after the chat.",
  },
];

export function CapabilitiesSection() {
  return (
    <section
      aria-labelledby="capabilities-title"
      className="landing-capabilities"
      id="capabilities"
    >
      <div className="landing-section-heading">
        <p className="landing-eyebrow font-mono">More than a chat window</p>
        <h2 className="text-balance" id="capabilities-title">
          One teammate. A wider field of work.
        </h2>
        <p>
          From live web research and connected business apps to meetings, calls
          and persistent missions, Kolu helps move real work forward.
        </p>
      </div>
      <div className="landing-capability-grid">
        {capabilities.map(({ icon: Icon, label, title, description, mark }) => (
          <article className="landing-capability" key={label}>
            <div className="landing-capability-top">
              <span aria-hidden="true" className="landing-capability-icon">
                <Icon size={19} strokeWidth={1.65} />
              </span>
              <span className="landing-capability-mark font-mono">{mark}</span>
            </div>
            <p className="landing-capability-label">{label}</p>
            <h3>{title}</h3>
            <p className="landing-capability-description">{description}</p>
          </article>
        ))}
      </div>
      <div className="landing-mission-note">
        <span aria-hidden="true" className="landing-mission-pulse" />
        <p>
          <strong>Built for outcomes, not just replies.</strong> Set a goal,
          give Kolu the context, and let a mission keep the work moving.
        </p>
      </div>
    </section>
  );
}
