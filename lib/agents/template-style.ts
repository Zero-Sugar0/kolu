// Shared visual keys for meeting and call agent templates. Pure data, so tests
// and the browser can both import it. The UI maps these keys to Lucide icons
// and Tailwind tint classes.

export const TEMPLATE_ACCENT_IDS = [
  "amber",
  "blue",
  "cyan",
  "emerald",
  "fuchsia",
  "indigo",
  "lime",
  "orange",
  "rose",
  "sky",
  "slate",
  "teal",
  "violet",
] as const;

export type TemplateAccentId = (typeof TEMPLATE_ACCENT_IDS)[number];

export const TEMPLATE_ICON_IDS = [
  "bed",
  "bell",
  "briefcase",
  "building",
  "car",
  "clipboard-check",
  "flag",
  "graduation-cap",
  "handshake",
  "headset",
  "heart-handshake",
  "house",
  "landmark",
  "lightbulb",
  "moon",
  "package",
  "paw-print",
  "phone",
  "receipt",
  "scale",
  "scissors",
  "shield",
  "shopping-bag",
  "smile",
  "target",
  "trending-up",
  "truck",
  "users",
  "utensils",
  "wrench",
  "calendar-clock",
  "message-circle-heart",
] as const;

export type TemplateIconId = (typeof TEMPLATE_ICON_IDS)[number];

export function isTemplateAccentId(value: string): value is TemplateAccentId {
  return (TEMPLATE_ACCENT_IDS as readonly string[]).includes(value);
}

export function isTemplateIconId(value: string): value is TemplateIconId {
  return (TEMPLATE_ICON_IDS as readonly string[]).includes(value);
}
