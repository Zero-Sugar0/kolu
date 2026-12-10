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
      "Search the live web, inspect sites, compare competitors and research markets. When an account is connected, Yed can sign in through its secure vault and work inside the site on your behalf.",
    icon: Globe2Icon,
    label: "Built-in browser",
    title: "Research without the tab juggling.",
  },
  {
    description:
      "Handle inbound calls and place approved outbound calls, follow a business brief, capture outcomes and keep the owner informed.",
    icon: AudioLinesIcon,
    label: "Voice calls",
    title: "Make the conversation happen.",
  },
  {
    description:
      "Bring Yed into Google Meet, Zoom, Webex and other supported meetings to follow the conversation, contribute and turn decisions into follow-through.",
    icon: CalendarClockIcon,
    label: "Live meetings",
    title: "A teammate in the room.",
  },
  {
    description:
      "Give Yed an outcome to work toward. Missions can keep running for hours or days, checking progress and continuing toward the goal.",
    icon: ListChecksIcon,
    label: "Long-running missions",
    title: "Keep going until the goal is done.",
  },
  {
    description:
      "Reach more than 2,100 connected tools and 4,300+ action endpoints to update business systems, coordinate workflows and get work done across your apps.",
    icon: ScanSearchIcon,
    label: "Leads & enrichment",
    title: "Find the right people. Learn what matters.",
  },
  {
    description:
      "Research keyword demand, search results, backlinks and competitor signals to uncover opportunities and turn them into a practical growth plan.",
    icon: CompassIcon,
    label: "SEO research",
    title: "See where your business can grow.",
  },
  {
    description:
      "Message Yed from iMessage, Slack, Telegram and WhatsApp. Keep work moving from the conversations your team already uses.",
    icon: MessageSquareTextIcon,
    label: "Work from your channels",
    title: "Your teammate is where you are.",
  },
  {
    description:
      "Keep account credentials in a user-scoped vault. Yed can use saved access to complete work without asking you to paste passwords into chat.",
    icon: ShieldCheckIcon,
    label: "Secure account access",
    title: "Access without exposing credentials.",
  },
  {
    description:
      "Turn an outcome into a mission that can plan, act, check progress and continue for hours or days, with controls to pause, resume or stop.",
    icon: WorkflowIcon,
    label: "Persistent execution",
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
          and persistent missions, Yed helps move real work forward.
        </p>
      </div>
      <ul className="landing-capability-grid">
        {capabilities.map(({ icon: Icon, label, title, description }) => (
          <li className="landing-capability" key={label}>
            <span aria-hidden="true" className="landing-capability-icon">
              <Icon size={19} strokeWidth={1.65} />
            </span>
            <p className="landing-capability-label">{label}</p>
            <h3>{title}</h3>
            <p className="landing-capability-description">{description}</p>
          </li>
        ))}
      </ul>
      <div className="landing-mission-note">
        <span aria-hidden="true" className="landing-mission-pulse" />
        <p>
          <strong>Built for outcomes, not just replies.</strong> Set a goal,
          give Yed the context, and let a mission keep the work moving.
        </p>
      </div>
    </section>
  );
}
