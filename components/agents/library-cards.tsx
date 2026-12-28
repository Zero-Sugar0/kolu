"use client";

import {
  AppWindowIcon,
  BedIcon,
  BellIcon,
  BotIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarClockIcon,
  CarIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  ClipboardCheckIcon,
  FlagIcon,
  GraduationCapIcon,
  HandshakeIcon,
  HeadsetIcon,
  HeartHandshakeIcon,
  HouseIcon,
  LandmarkIcon,
  LightbulbIcon,
  type LucideIcon,
  MessageCircleHeartIcon,
  MicIcon,
  MoonIcon,
  PackageIcon,
  PawPrintIcon,
  PhoneForwardedIcon,
  PhoneIcon,
  ReceiptIcon,
  ScaleIcon,
  ScissorsIcon,
  ShieldIcon,
  ShoppingBagIcon,
  SmileIcon,
  SparklesIcon,
  TargetIcon,
  TrendingUpIcon,
  TruckIcon,
  UsersIcon,
  UtensilsIcon,
  WrenchIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type {
  TemplateAccentId,
  TemplateIconId,
} from "@/lib/agents/template-style";
import { cn } from "@/lib/utils";

const TEMPLATE_ICONS: Record<TemplateIconId, LucideIcon> = {
  bed: BedIcon,
  bell: BellIcon,
  briefcase: BriefcaseIcon,
  building: Building2Icon,
  "calendar-clock": CalendarClockIcon,
  car: CarIcon,
  "clipboard-check": ClipboardCheckIcon,
  flag: FlagIcon,
  "graduation-cap": GraduationCapIcon,
  handshake: HandshakeIcon,
  headset: HeadsetIcon,
  "heart-handshake": HeartHandshakeIcon,
  house: HouseIcon,
  landmark: LandmarkIcon,
  lightbulb: LightbulbIcon,
  "message-circle-heart": MessageCircleHeartIcon,
  moon: MoonIcon,
  package: PackageIcon,
  "paw-print": PawPrintIcon,
  phone: PhoneIcon,
  receipt: ReceiptIcon,
  scale: ScaleIcon,
  scissors: ScissorsIcon,
  shield: ShieldIcon,
  "shopping-bag": ShoppingBagIcon,
  smile: SmileIcon,
  target: TargetIcon,
  "trending-up": TrendingUpIcon,
  truck: TruckIcon,
  users: UsersIcon,
  utensils: UtensilsIcon,
  wrench: WrenchIcon,
};

const ACCENT_STYLES: Record<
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

const PILL_TONES = {
  amber:
    "border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  sky: "border-sky-500/20 bg-sky-500/10 text-sky-800 dark:text-sky-300",
  violet:
    "border-violet-500/20 bg-violet-500/10 text-violet-800 dark:text-violet-300",
} as const;

export function AgentAvatarBadge({
  accent = "indigo",
  children,
  className,
}: {
  accent?: TemplateAccentId;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full ring-1",
        ACCENT_STYLES[accent].badge,
        className
      )}
    >
      {children ?? <BotIcon aria-hidden className="size-4" />}
    </span>
  );
}

export function AgentMetaPill({
  children,
  icon: Icon,
  tone,
}: {
  children: ReactNode;
  icon: LucideIcon;
  tone: keyof typeof PILL_TONES;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 font-medium text-[10px] leading-4",
        PILL_TONES[tone]
      )}
    >
      <Icon aria-hidden className="size-3 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function SavedAgentCard({
  description,
  meta,
  name,
  onOpen,
  pills,
}: {
  description: string;
  meta: string;
  name: string;
  onOpen: () => void;
  pills: ReactNode;
}) {
  return (
    <button
      className="flex h-full min-h-28 flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left shadow-[var(--shadow-card)] transition-colors hover:bg-accent/40"
      onClick={onOpen}
      type="button"
    >
      <span className="flex items-start gap-2.5">
        <AgentAvatarBadge />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="truncate font-medium text-sm">{name}</span>
            <span className="inline-flex max-w-full truncate rounded-full border border-border/70 bg-muted/80 px-1.5 py-0.5 text-[10px] text-muted-foreground leading-4">
              {meta}
            </span>
          </span>
        </span>
      </span>
      <span className="line-clamp-1 text-muted-foreground text-xs leading-5">
        {description}
      </span>
      <span className="mt-auto flex flex-wrap gap-1.5">{pills}</span>
    </button>
  );
}

export function GeneralAgentCard() {
  return (
    <div className="flex h-full min-h-28 flex-col gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
      <div className="flex items-start gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground ring-1 ring-primary/20">
          <BotIcon aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <p className="truncate font-medium text-sm">General assistant</p>
            <span className="inline-flex rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] text-muted-foreground leading-4">
              Built in · any meeting
            </span>
          </div>
        </div>
      </div>
      <p className="line-clamp-2 text-muted-foreground text-xs leading-5">
        A general teammate for any meeting, with every connected app. Use a
        custom agent when a meeting needs narrower limits.
      </p>
    </div>
  );
}

export function TemplateLibraryRow({
  accent,
  icon,
  name,
  onUse,
  summary,
}: {
  accent: TemplateAccentId;
  icon: TemplateIconId;
  name: string;
  onUse: () => void;
  summary: string;
}) {
  const Icon = TEMPLATE_ICONS[icon];
  const styles = ACCENT_STYLES[accent];
  return (
    <button
      className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-card px-2.5 py-2.5 text-left shadow-[var(--shadow-card)] transition-colors hover:bg-accent/40 sm:gap-3 sm:px-3"
      onClick={onUse}
      type="button"
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full ring-1",
          styles.badge
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-sm">{name}</span>
        <span className="mt-0.5 line-clamp-2 text-muted-foreground text-xs leading-5">
          {summary}
        </span>
      </span>
      <span
        className={cn(
          "inline-flex h-8 shrink-0 items-center rounded-full border bg-background/60 px-2 font-medium text-[11px] whitespace-nowrap sm:px-2.5",
          styles.button
        )}
      >
        <span className="sm:hidden">Use</span>
        <span className="hidden sm:inline">Use template</span>
        <ChevronRightIcon aria-hidden className="ml-0.5 size-3" />
      </span>
    </button>
  );
}

export const AGENT_PILL_ICONS = {
  apps: AppWindowIcon,
  ask: CircleHelpIcon,
  greeting: SparklesIcon,
  tone: MicIcon,
  transfer: PhoneForwardedIcon,
} as const;
