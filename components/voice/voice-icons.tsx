// Icons drawn for the Calls area. They are not from an icon set, so they match
// the page: signal bars for activity, a keypad tag for numbers, and a speech
// bubble with a voice wave for agents.

type IconProps = { className?: string };

const base = {
  "aria-hidden": true,
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.75,
  viewBox: "0 0 24 24",
} as const;

export function ActivityGlyph({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <title>Activity</title>
      <path d="M5 17v-3" />
      <path d="M10 17V9" />
      <path d="M15 17V5.5" />
      <circle cx="20" cy="17" fill="currentColor" r="1.3" stroke="none" />
    </svg>
  );
}

export function NumberGlyph({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <title>Numbers</title>
      <rect height="17" rx="5" width="17" x="3.5" y="3.5" />
      <circle cx="9" cy="9" fill="currentColor" r="1" stroke="none" />
      <circle cx="15" cy="9" fill="currentColor" r="1" stroke="none" />
      <circle cx="9" cy="15" fill="currentColor" r="1" stroke="none" />
      <circle cx="15" cy="15" fill="currentColor" r="1" stroke="none" />
    </svg>
  );
}

export function AgentGlyph({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <title>Agents</title>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.2V16H6.5A2.5 2.5 0 0 1 4 13.5z" />
      <path d="M8.5 8.8v2.4" />
      <path d="M12 7.6v4.8" />
      <path d="M15.5 8.8v2.4" />
    </svg>
  );
}

export function InboundGlyph({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <title>Incoming</title>
      <path d="M17 7 7 17" />
      <path d="M7.5 13.5V17h3.5" />
    </svg>
  );
}

export function OutboundGlyph({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <title>Outgoing</title>
      <path d="M7 17 17 7" />
      <path d="M9.5 7H17v7.5" />
    </svg>
  );
}
