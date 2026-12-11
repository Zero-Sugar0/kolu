// The dashboard the agent shows in the chat. Plain data, so the same shape goes from the
// tool to the card and the command center. Shared by server and client.

export type DashboardRange = "today" | "week" | "month";

export type DashboardMetric = {
  hint?: string;
  label: string;
  value: string;
};

export type DashboardSeries = {
  label: string;
  points: { label: string; value: number }[];
  title: string;
};

export type DashboardTable = {
  columns: string[];
  rows: string[][];
  title: string;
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
