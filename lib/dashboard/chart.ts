// Bar geometry for the dashboard's small charts. Pure, so the scaling is tested. The chart is
// drawn in a fixed viewBox, so it never changes the width of the card around it.

export const CHART_WIDTH = 320;
export const CHART_HEIGHT = 96;

export function barGeometry(
  values: number[],
  width = CHART_WIDTH,
  height = CHART_HEIGHT
) {
  const max = Math.max(0, ...values);
  const slot = values.length > 0 ? width / values.length : width;
  const barWidth = Math.max(1, slot * 0.7);
  return values.map((value, index) => {
    const barHeight = max > 0 ? Math.max(0, (value / max) * height) : 0;
    return {
      height: barHeight,
      width: barWidth,
      x: index * slot + (slot - barWidth) / 2,
      y: height - barHeight,
    };
  });
}

// What a small chart says in words: the total, the average per point, and the peak
// point. The card shows these under the bars, so the numbers are readable without the
// bars. Pure, so it is tested.
export function summariseSeries(points: { label: string; value: number }[]) {
  const values = points.map((point) => point.value);
  const total = values.reduce((sum, value) => sum + value, 0);
  const average = values.length > 0 ? total / values.length : 0;
  let peakIndex = -1;
  let peakValue = 0;
  values.forEach((value, index) => {
    if (value > peakValue) {
      peakValue = value;
      peakIndex = index;
    }
  });
  return {
    average: Math.round(average * 10) / 10,
    peak:
      peakIndex >= 0
        ? { index: peakIndex, label: points[peakIndex].label, value: peakValue }
        : null,
    total,
  };
}
