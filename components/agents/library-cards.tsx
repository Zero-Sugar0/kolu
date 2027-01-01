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
import { ACCENT_STYLES, PILL_TONES } from "@/lib/ui/accents";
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
