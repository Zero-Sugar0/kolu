import type { DashboardTone } from "@/lib/dashboard/types";

// Colour for each tone. Each class is written out in full, so the build can see it.
// Every tone works in light and dark mode, and bars are a little softer than the text
// so a row of bars never looks heavy.
export type ToneClasses = {
  bar: string;
  barSoft: string;
  border: string;
  dot: string;
  text: string;
  tint: string;
};

export const TONE_CLASSES: Record<DashboardTone, ToneClasses> = {
  danger: {
    bar: "fill-red-500 dark:fill-red-400",
    barSoft: "fill-red-500/35 dark:fill-red-400/35",
    border: "border-red-500/30",
    dot: "bg-red-500",
    text: "text-red-600 dark:text-red-400",
    tint: "bg-red-500/5",
  },
  info: {
    bar: "fill-sky-500 dark:fill-sky-400",
    barSoft: "fill-sky-500/35 dark:fill-sky-400/35",
    border: "border-sky-500/30",
    dot: "bg-sky-500",
    text: "text-sky-600 dark:text-sky-400",
    tint: "bg-sky-500/5",
  },
  neutral: {
    bar: "fill-foreground/80",
    barSoft: "fill-foreground/25",
    border: "border-border/60",
    dot: "bg-muted-foreground",
    text: "text-foreground",
    tint: "bg-muted/40",
  },
  primary: {
    bar: "fill-primary",
    barSoft: "fill-primary/35",
    border: "border-primary/30",
    dot: "bg-primary",
    text: "text-primary",
    tint: "bg-primary/5",
  },
  success: {
    bar: "fill-emerald-500 dark:fill-emerald-400",
    barSoft: "fill-emerald-500/35 dark:fill-emerald-400/35",
    border: "border-emerald-500/30",
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    tint: "bg-emerald-500/5",
  },
  violet: {
    bar: "fill-violet-500 dark:fill-violet-400",
    barSoft: "fill-violet-500/35 dark:fill-violet-400/35",
    border: "border-violet-500/30",
    dot: "bg-violet-500",
    text: "text-violet-600 dark:text-violet-400",
    tint: "bg-violet-500/5",
  },
  warning: {
    bar: "fill-amber-500 dark:fill-amber-400",
    barSoft: "fill-amber-500/35 dark:fill-amber-400/35",
    border: "border-amber-500/30",
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-400",
    tint: "bg-amber-500/5",
  },
};

// A tone the card does not know (for example one passed by the agent) falls back to
// neutral, so an unexpected value can never break the card.
export function toneClasses(tone: string | undefined): ToneClasses {
  if (tone && Object.hasOwn(TONE_CLASSES, tone)) {
    return TONE_CLASSES[tone as DashboardTone];
  }
  return TONE_CLASSES.neutral;
}
