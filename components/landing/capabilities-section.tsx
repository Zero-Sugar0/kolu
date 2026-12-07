import {
  AudioLinesIcon,
  CalendarClockIcon,
  CompassIcon,
  Globe2Icon,
  ListChecksIcon,
  ScanSearchIcon,
} from "lucide-react";

const capabilities = [
  {
    description:
      "Kolu can browse the web, gather useful context, and bring the findings back into the work you are doing.",
    icon: Globe2Icon,
    label: "Built-in browser",
    mark: "WEB / 01",
    title: "Research without the tab juggling.",
  },
  {
    description:
      "Set up voice conversations to follow up, ask questions, and keep business moving beyond the chat window.",
    icon: AudioLinesIcon,
    label: "Voice calls",
    mark: "VOICE / 02",
    title: "Make the conversation happen.",
  },
  {
    description:
      "Kolu can join live meetings, follow the discussion, and help carry decisions into the next steps.",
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
      "Search for promising leads, enrich the details, and turn scattered research into a clearer path to outreach.",
    icon: ScanSearchIcon,
    label: "Leads & enrichment",
    mark: "SIGNALS / 05",
    title: "Find the right people. Learn what matters.",
  },
  {
    description:
      "Explore search opportunities and useful competitive context, then bring the findings into a practical plan.",
    icon: CompassIcon,
    label: "SEO research",
    mark: "SEARCH / 06",
    title: "See where your business can grow.",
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
          Kolu brings research, conversations, and follow-through together, so
          the work does not stop at a good answer.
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
