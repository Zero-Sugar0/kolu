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

// Richer displays. Each block is one card in the command center. All optional and additive:
// a dashboard with no blocks renders exactly as before.
export type DashboardTrend = {
  kind: "trend";
  // Same length as points: the values of the previous period, in the same order.
  previous: number[];
  points: { label: string; value: number }[];
  title: string;
  tone?: DashboardTone;
  unit?: string;
};

export type DashboardShare = {
  kind: "share";
  slices: { label: string; tone?: DashboardTone; value: number }[];
  title: string;
  tone?: DashboardTone;
};

export type DashboardProgress = {
  items: { done: number; label: string; tone?: DashboardTone; total: number }[];
  kind: "progress";
  title: string;
};

export type DashboardFunnel = {
  kind: "funnel";
  stages: { label: string; tone?: DashboardTone; value: number }[];
  title: string;
};

export type DashboardHeatmap = {
  // One row per weekday (Mon first), one column per hour (0 to 23).
  columns: string[];
  kind: "heatmap";
  rows: string[];
  title: string;
  tone?: DashboardTone;
  values: number[][];
};

export type DashboardAttention = {
  items: {
    detail: string;
    href?: string;
    label: string;
    tone: DashboardTone;
  }[];
  kind: "attention";
  title: string;
};

// Visual blocks the agent can show: a table, bars, a callout and a stat.
export type DashboardTableBlock = {
  columns: string[];
  kind: "table";
  rows: string[][];
  title: string;
  tone?: DashboardTone;
};

export type DashboardBarBlock = {
  bars: { label: string; value: number }[];
  kind: "bar";
  title: string;
  tone?: DashboardTone;
  unit?: string;
};

export type DashboardCalloutBlock = {
  kind: "callout";
  text: string;
  title: string;
  tone?: DashboardTone;
};

export type DashboardStatBlock = {
  hint?: string;
  kind: "stat";
  title: string;
  tone?: DashboardTone;
  value: string;
};

export type DashboardBlock =
  | DashboardTrend
  | DashboardShare
  | DashboardProgress
  | DashboardFunnel
  | DashboardHeatmap
  | DashboardAttention
  | DashboardTableBlock
  | DashboardBarBlock
  | DashboardCalloutBlock
  | DashboardStatBlock;

export type DashboardData = {
  blocks?: DashboardBlock[];
  generatedAt: string;
  metrics: DashboardMetric[];
  notice?: string;
  range: DashboardRange;
  series: DashboardSeries[];
  tables: DashboardTable[];
  title: string;
};

export const DASHBOARD_SECTIONS = [
  "autopilot",
  "spend",
  "calls",
  "conversations",
  "missions",
  "performance",
  "tasks",
  "approvals",
] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];
