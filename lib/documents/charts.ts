// Chart geometry shared by both renderers, so a chart looks the same in either. Pure: it turns
// values into positions, and the renderers draw the positions.

export type ChartPoint = { label: string; value: number };

const PALETTE = [
  "#1e3a5f",
  "#3f6b2f",
  "#b45309",
  "#0f766e",
  "#6d28d9",
  "#be123c",
  "#475569",
];

export function seriesColour(index: number): string {
  return PALETTE[index % PALETTE.length];
}

// A bar's top and height, relative to the chart's drawing area. The tallest bar fills it.
export function barGeometry(
  points: ChartPoint[],
  width: number,
  height: number
) {
  const max = Math.max(1e-9, ...points.map((point) => point.value));
  const slot = width / points.length;
  const barWidth = slot * 0.6;
  return points.map((point, index) => {
    const barHeight = (point.value / max) * height;
    return {
      height: barHeight,
      label: point.label,
      value: point.value,
      width: barWidth,
      x: index * slot + (slot - barWidth) / 2,
      y: height - barHeight,
    };
  });
}

// The line through the points, as the x and y of each, relative to the drawing area.
export function lineGeometry(
  points: ChartPoint[],
  width: number,
  height: number
) {
  const max = Math.max(1e-9, ...points.map((point) => point.value));
  const step = points.length > 1 ? width / (points.length - 1) : 0;
  return points.map((point, index) => ({
    label: point.label,
    value: point.value,
    x: points.length > 1 ? index * step : width / 2,
    y: height - (point.value / max) * height,
  }));
}

// Each slice's share of the whole, and where its arc starts and ends, in turns (0 to 1).
export function donutSlices(points: ChartPoint[]) {
  const total = points.reduce((sum, point) => sum + point.value, 0);
  let start = 0;
  return points.map((point, index) => {
    const share = total > 0 ? point.value / total : 0;
    const slice = {
      colour: seriesColour(index),
      end: start + share,
      label: point.label,
      share,
      start,
      value: point.value,
    };
    start += share;
    return slice;
  });
}

// Gridline values for an axis, in round steps from zero, so the labels read naturally: 0, 50,
// 100, 150. Returns the top of the axis and the tick values.
export function niceTicks(
  max: number,
  count = 4
): { top: number; ticks: number[] } {
  const raw = Math.max(max, 1e-9) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalised = raw / magnitude;
  const step =
    (normalised <= 1
      ? 1
      : normalised <= 2
        ? 2
        : normalised <= 2.5
          ? 2.5
          : normalised <= 5
            ? 5
            : 10) * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  return { ticks, top: Math.max(top, step) };
}
