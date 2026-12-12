// Formatting for the dashboard. Pure, so the numbers read the same everywhere and are tested.

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    value
  );
}

export function formatMoney(usd: number): string {
  if (usd > 0 && usd < 0.01) {
    return "< $0.01";
  }
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format(usd);
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)} sec`;
  }
  const minutes = seconds / 60;
  return minutes >= 100
    ? `${Math.round(minutes)} min`
    : `${minutes.toFixed(1)} min`;
}

// Percent change from previous to current. Null when there was nothing before to compare with.
export function percentChange(
  current: number,
  previous: number
): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function changeLabel(change: number | null): string {
  if (change === null) {
    return "new";
  }
  if (change === 0) {
    return "no change";
  }
  const sign = change > 0 ? "+" : "−";
  return `${sign}${Math.abs(change).toFixed(Math.abs(change) >= 10 ? 0 : 1)}%`;
}

// Whether a change is an improvement, or null when it is neither.
export function changeIsGood(
  change: number | null,
  goodWhenUp: boolean
): boolean | null {
  if (change === null || change === 0) {
    return null;
  }
  return goodWhenUp ? change > 0 : change < 0;
}

// SVG points for a sparkline in a fixed box. A flat or empty series draws a flat line.
export function sparklinePoints(
  values: number[],
  width = 120,
  height = 32
): string {
  if (values.length === 0) {
    return "";
  }
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values
    .map((value, index) => {
      const y =
        span === 0 ? height / 2 : height - ((value - min) / span) * height;
      return `${(index * step).toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
