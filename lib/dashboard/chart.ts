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
