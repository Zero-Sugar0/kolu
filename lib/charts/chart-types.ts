// The chart types the chat can draw, and the checks on their data. Pure, so the
// rules are tested without the renderer. Existing types keep their names, so any
// chart already in a conversation still draws.

export const CHART_TYPES = [
  "bar",
  "line",
  "area",
  "pie",
  "donut",
  "horizontal_bar",
  "radial",
  "funnel",
] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export type ChartPoint = { label: string; value: number };

export type ChartResultData = {
  chartType: ChartType;
  points: ChartPoint[];
  title: string;
  // Shown after each value in tooltips and totals, such as "min", "%" or "$". Optional.
  unit?: string;
};

// Radial bars stop being readable past a handful of rings, so the renderer keeps the
// largest values.
export const RADIAL_MAX_RINGS = 8;

export function isChartResult(value: unknown): value is ChartResultData {
  if (!value || typeof value !== "object") {
    return false;
  }
  const result = value as Partial<ChartResultData>;
  return (
    (CHART_TYPES as readonly string[]).includes(result.chartType ?? "") &&
    typeof result.title === "string" &&
    Array.isArray(result.points) &&
    result.points.length > 0 &&
    result.points.every(
      (point) =>
        point &&
        typeof point.label === "string" &&
        typeof point.value === "number" &&
        Number.isFinite(point.value)
    ) &&
    (result.unit === undefined || typeof result.unit === "string")
  );
}

// Each point's share of the total, as a whole percentage. Zero when the total is zero.
export function shareOf(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

// The points a radial chart draws: the largest first, capped to the readable rings.
export function radialRings(points: ChartPoint[]): ChartPoint[] {
  return [...points]
    .sort((a, b) => b.value - a.value)
    .slice(0, RADIAL_MAX_RINGS);
}

// Funnels read top to bottom, so each stage must not be bigger than the one before it.
// The renderer keeps the given order; this only reports whether the order is sensible.
export function funnelIsDescending(points: ChartPoint[]): boolean {
  return points.every(
    (point, index) => index === 0 || point.value <= points[index - 1].value
  );
}
