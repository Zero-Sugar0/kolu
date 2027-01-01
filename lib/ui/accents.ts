// Shared accent recipe extracted from the agent template cards. These are the
// existing 10% tint / 20% border Tailwind hues already used by Use / template
// rows. Do not add new colors here.

import type { TemplateAccentId } from "@/lib/agents/template-style";

export const ACCENT_STYLES: Record<
  TemplateAccentId,
  { badge: string; button: string }
> = {
  amber: {
    badge:
      "bg-amber-500/10 text-amber-800 ring-amber-500/20 dark:text-amber-300",
    button:
      "border-amber-500/20 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300",
  },
  blue: {
    badge: "bg-blue-500/10 text-blue-800 ring-blue-500/20 dark:text-blue-300",
    button:
      "border-blue-500/20 text-blue-800 hover:bg-blue-500/10 dark:text-blue-300",
  },
  cyan: {
    badge: "bg-cyan-500/10 text-cyan-800 ring-cyan-500/20 dark:text-cyan-300",
    button:
      "border-cyan-500/20 text-cyan-800 hover:bg-cyan-500/10 dark:text-cyan-300",
  },
  emerald: {
    badge:
      "bg-emerald-500/10 text-emerald-800 ring-emerald-500/20 dark:text-emerald-300",
    button:
      "border-emerald-500/20 text-emerald-800 hover:bg-emerald-500/10 dark:text-emerald-300",
  },
  fuchsia: {
    badge:
      "bg-fuchsia-500/10 text-fuchsia-800 ring-fuchsia-500/20 dark:text-fuchsia-300",
    button:
      "border-fuchsia-500/20 text-fuchsia-800 hover:bg-fuchsia-500/10 dark:text-fuchsia-300",
  },
  indigo: {
    badge:
      "bg-indigo-500/10 text-indigo-800 ring-indigo-500/20 dark:text-indigo-300",
    button:
      "border-indigo-500/20 text-indigo-800 hover:bg-indigo-500/10 dark:text-indigo-300",
  },
  lime: {
    badge: "bg-lime-500/10 text-lime-800 ring-lime-500/20 dark:text-lime-300",
    button:
      "border-lime-500/20 text-lime-800 hover:bg-lime-500/10 dark:text-lime-300",
  },
  orange: {
    badge:
      "bg-orange-500/10 text-orange-800 ring-orange-500/20 dark:text-orange-300",
    button:
      "border-orange-500/20 text-orange-800 hover:bg-orange-500/10 dark:text-orange-300",
  },
  rose: {
    badge: "bg-rose-500/10 text-rose-800 ring-rose-500/20 dark:text-rose-300",
    button:
      "border-rose-500/20 text-rose-800 hover:bg-rose-500/10 dark:text-rose-300",
  },
  sky: {
    badge: "bg-sky-500/10 text-sky-800 ring-sky-500/20 dark:text-sky-300",
    button:
      "border-sky-500/20 text-sky-800 hover:bg-sky-500/10 dark:text-sky-300",
  },
  slate: {
    badge:
      "bg-slate-500/10 text-slate-800 ring-slate-500/20 dark:text-slate-300",
    button:
      "border-slate-500/20 text-slate-800 hover:bg-slate-500/10 dark:text-slate-300",
  },
  teal: {
    badge: "bg-teal-500/10 text-teal-800 ring-teal-500/20 dark:text-teal-300",
    button:
      "border-teal-500/20 text-teal-800 hover:bg-teal-500/10 dark:text-teal-300",
  },
  violet: {
    badge:
      "bg-violet-500/10 text-violet-800 ring-violet-500/20 dark:text-violet-300",
    button:
      "border-violet-500/20 text-violet-800 hover:bg-violet-500/10 dark:text-violet-300",
  },
};

export const PILL_TONES = {
  amber:
    "border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  emerald:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  indigo:
    "border-indigo-500/20 bg-indigo-500/10 text-indigo-800 dark:text-indigo-300",
  rose: "border-rose-500/20 bg-rose-500/10 text-rose-800 dark:text-rose-300",
  sky: "border-sky-500/20 bg-sky-500/10 text-sky-800 dark:text-sky-300",
  slate:
    "border-slate-500/20 bg-slate-500/10 text-slate-800 dark:text-slate-300",
  violet:
    "border-violet-500/20 bg-violet-500/10 text-violet-800 dark:text-violet-300",
} as const;

export type PillTone = keyof typeof PILL_TONES;

export const ACCENT_BADGE =
  "bg-{hue}-500/10 text-{hue}-800 ring-1 ring-{hue}-500/20 dark:text-{hue}-300";

export const ACCENT_PILL_BTN =
  "border border-{hue}-500/20 bg-background/60 text-{hue}-800 hover:bg-{hue}-500/10 dark:text-{hue}-300 transition-colors duration-150";

export function accentBadge(hue: TemplateAccentId): string {
  return ACCENT_STYLES[hue].badge;
}

export function accentButton(hue: TemplateAccentId): string {
  return ACCENT_STYLES[hue].button;
}

export function usageShareTone(share: number): string {
  if (share >= 100) {
    return "bg-rose-500";
  }
  if (share >= 80) {
    return "bg-amber-500";
  }
  return "bg-foreground";
}
