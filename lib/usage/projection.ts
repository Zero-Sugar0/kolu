import {
  BROWSER_OVERAGE_USD_PER_HOUR,
  CALL_OVERAGE_USD,
  MEETING_OVERAGE_USD_PER_HOUR,
} from "@/lib/billing/allowances";

const RATE: Record<string, number> = {
  browser: BROWSER_OVERAGE_USD_PER_HOUR,
  calls: CALL_OVERAGE_USD,
  meetings: MEETING_OVERAGE_USD_PER_HOUR,
};

export function projectedUsageLine(input: {
  id: string;
  included: number;
  now: Date;
  resetsAt: Date;
  start: Date;
  unit: string;
  used: number;
}): string | null {
  const elapsed = input.now.getTime() - input.start.getTime();
  const span = input.resetsAt.getTime() - input.start.getTime();
  if (!(elapsed > 0 && span > 0 && input.included > 0)) {
    return null;
  }
  const projected = (input.used / elapsed) * span;
  if (!(input.used >= input.included * 0.5 || projected > input.included)) {
    return null;
  }
  const rounded = Math.round(projected);
  const over = Math.max(0, projected - input.included);
  const rate = RATE[input.id] ?? 0;
  const overage =
    over > 0 && rate > 0 ? `, about $${Math.round(over * rate)} overage` : "";
  return `On track for ~${rounded.toLocaleString("en-US")} of ${input.included.toLocaleString("en-US")} ${input.unit}${overage}`;
}
