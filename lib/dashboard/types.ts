// The dashboard the agent shows in the chat. Plain data, so the same shape goes from the
// tool to the card and the command center. Shared by server and client.

export type DashboardRange = "today" | "week" | "month";

// A colour meaning, not a colour: the card turns it into the right classes for light and
// dark mode. Anything left out uses "neutral", which is how the dashboard looked before.
export const DASHBOARD_TONES = [
  "neutral",
  "primary",
  "info",
  "success",
  "warning",
  "danger",
  "violet",
] as const;
export type DashboardTone = (typeof DASHBOARD_TONES)[number];

export type DashboardMetric = {
  hint?: string;
  label: string;
  tone?: DashboardTone;
  value: string;
};

export type DashboardSeries = {
  label: string;
  points: { label: string; value: number }[];
  title: string;
  tone?: DashboardTone;
};

export type DashboardTable = {
  columns: string[];
  rows: string[][];
  title: string;
  tone?: DashboardTone;
};

export type DashboardData = {
  generatedAt: string;
  metrics: DashboardMetric[];
  notice?: string;
  range: DashboardRange;
  series: DashboardSeries[];
  tables: DashboardTable[];
  title: string;
};

export const DASHBOARD_SECTIONS = [
  "calls",
  "conversations",
  "missions",
  "tasks",
  "approvals",
] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];
