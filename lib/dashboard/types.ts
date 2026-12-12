// The dashboard the agent shows in the web chat. Plain data, so one shape goes from the tool
// to the card, the command center and the refresh route. Shared by server and client.

export type DashboardRange = "today" | "week" | "month";

export const DASHBOARD_SECTIONS = [
  "spend",
  "calls",
  "conversations",
  "missions",
  "performance",
  "tasks",
  "approvals",
] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];

export type DashboardMetric = {
  // Percent change against the previous period of the same length. Null when there was no
  // previous period to compare with.
  change: number | null;
  // Whether a rise is good for this metric (more calls: yes; more overdue tasks: no).
  goodWhenUp: boolean;
  hint?: string;
  label: string;
  // Up to 30 values, oldest first, for a sparkline. Empty when there is no series.
  sparkline: number[];
  value: string;
};

export type DashboardSeries = {
  label: string;
  points: { label: string; value: number }[];
  section?: DashboardSection;
  title: string;
};

export type DashboardTable = {
  columns: string[];
  // A page of the app each row opens, or null when a row has no page. Optional for tables the
  // agent supplied itself.
  hrefs?: (string | null)[];
  rows: string[][];
  section?: DashboardSection;
  title: string;
};

export type DashboardData = {
  generatedAt: string;
  metrics: DashboardMetric[];
  notice?: string;
  range: DashboardRange;
  sections: DashboardSection[];
  series: DashboardSeries[];
  tables: DashboardTable[];
  title: string;
};

export const SECTION_LABELS: Record<DashboardSection, string> = {
  approvals: "Approvals",
  calls: "Calls",
  conversations: "Messages",
  missions: "Missions",
  performance: "Agent performance",
  spend: "Spend",
  tasks: "Tasks",
};
