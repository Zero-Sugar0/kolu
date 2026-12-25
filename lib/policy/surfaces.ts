// Background agent surfaces that share the code-level action policy.
export const BACKGROUND_SURFACES = [
  "mission",
  "event",
  "channel",
  "daily-check",
  "timer",
  "recipe",
  "autopilot",
] as const;

export type BackgroundSurface = (typeof BACKGROUND_SURFACES)[number];

export function isBackgroundSurface(
  value: unknown
): value is BackgroundSurface {
  return (
    typeof value === "string" &&
    (BACKGROUND_SURFACES as readonly string[]).includes(value)
  );
}
