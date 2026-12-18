// Where a figure the agent supplied came from, shown on the card. Every agent-supplied figure is
// labelled "Agent-reported", so it is never mistaken for data from a connected app. Pure, so the
// wording is tested.

const MAX_TITLE = 80;
const LABEL = "Agent-reported";

// The label for one figure: "Agent-reported · HubSpot, 18 Dec".
export function agentLabel(source: string): string {
  return `${LABEL} · ${source.trim()}`;
}

// A metric's hint line with the label added after any existing hint.
export function sourcedHint(hint: string | undefined, source: string): string {
  const label = agentLabel(source);
  return hint ? `${hint} · ${label}` : label;
}

// A title with the label added, kept within the title limit. The title is shortened, not the label.
export function sourcedTitle(title: string, source: string): string {
  const suffix = ` · ${agentLabel(source)}`;
  const room = Math.max(0, MAX_TITLE - suffix.length);
  return `${title.slice(0, room)}${suffix}`.slice(0, MAX_TITLE);
}
