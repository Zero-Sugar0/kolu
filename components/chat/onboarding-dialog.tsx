// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short multi-step form; it re-renders only while open.
"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { createChannelLinkCode } from "@/app/(chat)/settings/channel-actions";
import { ChannelIcon } from "@/components/chat/channel-icons";
import { LanguagePicker } from "@/components/chat/language-picker";
import { OpenChannelButton } from "@/components/chat/open-channel-button";
import { ProactiveSettings } from "@/components/chat/proactive-settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ChannelProvider } from "@/lib/channels/providers";
import { ONBOARDING_APP_SECTIONS } from "@/lib/onboarding/apps";
import { missingSetup } from "@/lib/onboarding/completeness";
import { buildFirstMessage } from "@/lib/onboarding/first-message";
import { TONE_OPTIONS, type ToneChoice } from "@/lib/onboarding/style";
import {
  parseWeekHours,
  serializeWeekHours,
  WEEK_DAYS,
  type WeekDay,
  type WeekHours,
} from "@/lib/voice/business";

export type OnboardingInitial = {
  appLogos: Record<string, string>;
  businessDescription: string;
  businessName: string;
  connectedApps: string[];
  currency: string;
  domain: string;
  hours: string;
  industry: string;
  name: string;
  timeZone: string;
};

function currencyOptions(current: string): string[] {
  const supported =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("currency")
      : [];
  const codes = supported.length > 0 ? [...supported] : ["USD"];
  return current && !codes.includes(current) ? [current, ...codes] : codes;
}

// The setup steps, in order. App steps come back here after an app signs in.
const STEPS = [
  "intro",
  "about",
  "business",
  "hours",
  "style",
  "knowledge",
  "apps-social",
  "apps-communication",
  "apps-work",
  "apps-services",
  "channels",
  "proactive",
  "done",
] as const;
type Step = (typeof STEPS)[number];

// Fixed copy for the intro card. Yed does not write these.
const INTRO_POINTS = [
  "Answers messages and calls for your business, from the channels you connect.",
  "Works in the apps you connect, such as email, calendar and your CRM.",
  "Remembers what you teach it, searches your knowledge base, and checks in on what needs you.",
];

const KNOWLEDGE_NOTES_MAX = 8000;

// Up to twelve apps per section, each skippable. Apps connect through the same
// flow as the Apps page, and the owner comes straight back to this step.
const APP_SECTIONS = ONBOARDING_APP_SECTIONS;

const APP_NAMES = new Map(
  APP_SECTIONS.flatMap((section) =>
    section.apps.map((app) => [app.slug, app.name] as const)
  )
);

// Channels the agent can reach the owner on, or the owner can reach it from.
const CHANNELS: { name: string; provider: ChannelProvider }[] = [
  { name: "iMessage", provider: "imessage" },
  { name: "Slack", provider: "slack" },
  { name: "Telegram", provider: "telegram" },
];

// Half-hour slots, so every opening and closing time is a dropdown choice.
const TIME_SLOTS = Array.from({ length: 48 }, (_, index) => {
  const hours = Math.floor(index / 2);
  const minutes = index % 2 === 0 ? "00" : "30";
  const value = `${String(hours).padStart(2, "0")}:${minutes}`;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours < 12 ? "AM" : "PM";
  return { label: `${hour12}:${minutes} ${suffix}`, value };
});

function timeZoneOptions(current: string): string[] {
  const supported =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [];
  const zones = supported.length > 0 ? [...supported] : ["UTC"];
  return zones.includes(current) ? zones : [current, ...zones];
}

function detectedTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

// The app's own logo, from Composio. A letter stands in if there is none.
function AppLogo({ logo, name }: { logo?: string; name: string }) {
  if (logo) {
    return (
      // biome-ignore lint/performance/noImgElement: logos are remote and small
      <img
        alt=""
        className="size-6 shrink-0 rounded-md bg-muted object-contain"
        height={24}
        loading="lazy"
        src={logo}
        width={24}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted font-semibold text-muted-foreground text-xs"
    >
      {name.charAt(0)}
    </span>
  );
}

// Saves one step. The dialog never blocks on a failed save: it shows the error
// and stays on the same step, so nothing is lost.
async function postStep(body: unknown): Promise<boolean> {
  try {
    const response = await fetch("/api/onboarding", {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      toast.error(data?.error ?? "Could not save. Try again.");
      return false;
    }
    return true;
  } catch {
    toast.error("Could not save. Check your connection and try again.");
    return false;
  }
}

const WEEK_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABEL: Record<(typeof WEEK_ORDER)[number], string> = {
  fri: "Fri",
  mon: "Mon",
  sat: "Sat",
  sun: "Sun",
  thu: "Thu",
  tue: "Tue",
  wed: "Wed",
};

// "Mon–Fri, 09:00–17:00" when every open day has the same hours, otherwise the days.
function hoursSummary(week: WeekHours): string {
  const open = WEEK_ORDER.filter((day) => week[day]);
  if (open.length === 0) {
    return "Closed all week";
  }
  const first = week[open[0]];
  const uniform = open.every(
    (day) =>
      week[day]?.open === first?.open && week[day]?.close === first?.close
  );
  const days = open.map((day) => DAY_LABEL[day]);
  const contiguous =
    open.length > 2 &&
    open.every(
      (day, i) =>
        i === 0 ||
        WEEK_ORDER.indexOf(day) === WEEK_ORDER.indexOf(open[i - 1]) + 1
    );
  const daysText = contiguous ? `${days[0]}–${days.at(-1)}` : days.join(", ");
  return uniform && first
    ? `${daysText}, ${first.open}–${first.close}`
    : daysText;
}

function appsSummary(connected: Set<string>): string {
  if (connected.size === 0) {
    return "None yet";
  }
  return [...connected].map((slug) => APP_NAMES.get(slug) ?? slug).join(", ");
}

function channelsSummary(
  codes: Partial<Record<ChannelProvider, unknown>>
): string {
  const names = CHANNELS.filter((channel) => codes[channel.provider]).map(
    (channel) => channel.name
  );
  return names.length > 0 ? names.join(", ") : "None yet";
}

function knowledgeSummary(notesSaved: boolean, uploaded: number): string {
  const parts = [
    notesSaved ? "Notes saved" : "",
    uploaded > 0 ? `${uploaded} entries from documents` : "",
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "None yet";
}

export function OnboardingDialog({ initial }: { initial: OnboardingInitial }) {
  const [open, setOpen] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(initial.name);
  const [domain, setDomain] = useState(initial.domain);
  const [knowledgeText, setKnowledgeText] = useState("");
  const [tone, setTone] = useState<ToneChoice>("friendly");
  const [languages, setLanguages] = useState("");
  const [avoid, setAvoid] = useState("");
  const [notesSaved, setNotesSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [businessName, setBusinessName] = useState(initial.businessName);
  const [businessDescription, setBusinessDescription] = useState(
    initial.businessDescription
  );
  const [industry, setIndustry] = useState(initial.industry);
  const [currency, setCurrency] = useState(initial.currency);
  const [timeZone, setTimeZone] = useState(
    initial.timeZone || detectedTimeZone()
  );
  const [week, setWeek] = useState<WeekHours>(() =>
    parseWeekHours(initial.hours)
  );
  // The hours the server holds. Empty until the owner presses Next on the hours
  // step, which confirms them; changing a day alone saves nothing.
  const [hoursSaved, setHoursSaved] = useState(initial.hours);
  const missing = missingSetup({
    currency,
    description: businessDescription,
    hours: hoursSaved,
    industry,
    name: businessName,
    timeZone,
  });
  // Connecting an app leaves for the app's sign-in page, and the owner comes back
  // to a fresh load, so the list only needs the server's copy.
  const connected = new Set(initial.connectedApps);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [codes, setCodes] = useState<
    Partial<
      Record<
        ChannelProvider,
        {
          code: string;
          expiresAt: string;
          imessageNumber: string | null;
          telegramBot: string | null;
        }
      >
    >
  >({});
  const [codePending, setCodePending] = useState<ChannelProvider | null>(null);

  const zones = useMemo(() => timeZoneOptions(timeZone), [timeZone]);
  const step: Step = STEPS[stepIndex] ?? "done";

  // Returning from an app sign-in lands here with ?onboarding=<step>. Show that
  // step and say which app connected, then clear the address.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get("onboarding");
    const connectedSlug = params.get("connected");
    const index = STEPS.indexOf(target as Step);
    if (index > 0) {
      setStepIndex(index);
    }
    if (connectedSlug) {
      toast.success(
        `${APP_NAMES.get(connectedSlug) ?? connectedSlug} is connected.`
      );
    }
    if (target || connectedSlug) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  function next() {
    setStepIndex((index) => Math.min(index + 1, STEPS.length - 1));
  }

  // Goes back one step. What the owner already entered stays as it is.
  function back() {
    setStepIndex((index) => Math.max(index - 1, 0));
  }

  async function saveAndNext() {
    setSaving(true);
    const body = stepBody(step);
    const ok = body ? await postStep(body) : true;
    setSaving(false);
    if (ok) {
      if (step === "knowledge" && body) {
        setNotesSaved(true);
      }
      if (step === "hours") {
        setHoursSaved(serializeWeekHours(week));
      }
      next();
    }
  }

  async function finish() {
    setSaving(true);
    const ok = await postStep({ complete: true, skipped: missing });
    setSaving(false);
    if (ok) {
      setOpen(false);
    }
  }

  // Skips the rest of setup. The owner can change everything later in Settings.
  async function skipSetup() {
    setSaving(true);
    const ok = await postStep({ complete: true });
    setSaving(false);
    if (ok) {
      setOpen(false);
    }
  }

  // Finishes setup, then opens a chat whose first message asks Yed to get
  // started. Like a recipe, the owner sees the message as their own.
  async function talkToYed() {
    setSaving(true);
    const ok = await postStep({ complete: true, skipped: missing });
    setSaving(false);
    if (!ok) {
      return;
    }
    const prompt = buildFirstMessage({
      apps: [...connected].map((slug) => APP_NAMES.get(slug) ?? slug),
      domain: domain.trim(),
      missing,
    });
    setOpen(false);
    window.location.assign(
      `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/chat?prompt=${encodeURIComponent(prompt)}`
    );
  }

  // Adds one TXT, MD or PDF file to the knowledge base. Scanned PDFs are refused.
  async function uploadKnowledge(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/knowledge/upload", {
        body,
        method: "POST",
      });
      const result = (await response.json().catch(() => ({}))) as {
        added?: number;
        error?: string;
      };
      if (!(response.ok && result.added)) {
        throw new Error(result.error ?? "Could not add that document.");
      }
      setUploadedCount((count) => count + (result.added ?? 0));
      toast.success(`Added ${result.added} entries from ${file.name}.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add that document."
      );
    } finally {
      setUploading(false);
    }
  }

  async function connectApp(slug: string) {
    setConnecting(slug);
    try {
      const response = await fetch("/api/apps", {
        body: JSON.stringify({ returnTo: `/chat?onboarding=${step}`, slug }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectUrl?: string;
      };
      if (!(response.ok && result.redirectUrl)) {
        throw new Error(result.error ?? "Could not start the connection.");
      }
      window.location.assign(result.redirectUrl);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not start the connection."
      );
      setConnecting(null);
    }
  }

  async function getChannelCode(provider: ChannelProvider) {
    setCodePending(provider);
    const result = await createChannelLinkCode(provider);
    setCodePending(null);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    setCodes((current) => ({
      ...current,
      [provider]: {
        code: result.code,
        expiresAt: result.expiresAt,
        imessageNumber: result.imessageNumber,
        telegramBot: result.telegramBot,
      },
    }));
  }

  function stepBody(current: Step): Record<string, unknown> | null {
    if (current === "about") {
      return name.trim() ? { name: name.trim() } : null;
    }
    if (current === "business") {
      return {
        business: {
          currency: currency || undefined,
          description: businessDescription.trim() || undefined,
          domain: domain.trim() || undefined,
          industry: industry.trim() || undefined,
          name: businessName.trim() || undefined,
        },
      };
    }
    if (current === "hours") {
      return {
        business: { hours: serializeWeekHours(week) },
        timeZone,
      };
    }
    if (current === "style") {
      return {
        style: {
          avoid: avoid.trim() || undefined,
          languages: languages.trim() || undefined,
          tone,
        },
      };
    }
    if (current === "knowledge") {
      const notes = knowledgeText.trim();
      return notes ? { knowledge: notes } : null;
    }
    return null;
  }

  function updateDay(day: WeekDay, value: WeekHours[WeekDay]) {
    setWeek((prev) => ({ ...prev, [day]: value }));
  }

  const appSection = APP_SECTIONS.find((section) => section.step === step);

  return (
    <Dialog
      onOpenChange={(isOpen) => {
        // Closing with Escape or a click outside hides it for this visit only.
        if (!isOpen) {
          setOpen(false);
        }
      }}
      open={open}
    >
      {/* A fixed height keeps the card still while the owner types. */}
      <DialogContent className="flex h-[min(46rem,calc(100dvh-2rem))] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div className="flex flex-col gap-1 border-border border-b px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div aria-hidden="true" className="flex gap-1">
              {STEPS.map((item, index) => (
                <span
                  className={`h-1 w-4 rounded-full sm:w-5 ${index <= stepIndex ? "bg-foreground" : "bg-border"}`}
                  key={item}
                />
              ))}
            </div>
            {step === "done" ? null : (
              <Button
                className="h-7 px-2 text-muted-foreground text-xs"
                disabled={saving}
                onClick={skipSetup}
                type="button"
                variant="ghost"
              >
                Skip setup
              </Button>
            )}
          </div>
          <DialogHeader className="gap-1 pt-2 text-left">
            <DialogTitle className="text-lg">
              {step === "intro" && "Hello, I'm Yed, your AI teammate"}
              {step === "about" && "Welcome. What should we call you?"}
              {step === "business" && "Tell us about your business"}
              {step === "hours" && "When does your business work?"}
              {step === "style" && "How should Yed sound?"}
              {step === "knowledge" && "Add what Yed should know"}
              {appSection?.title}
              {step === "channels" && "Where should Yed reach you?"}
              {step === "proactive" && "How proactive should Yed be?"}
              {step === "done" && "You're all set"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              {step === "intro" &&
                "Three things Yed does for your business. You can skip ahead at any time."}
              {step === "about" && "Yed uses your name when it talks to you."}
              {step === "business" &&
                "Yed uses this when it answers calls and works for you."}
              {step === "hours" &&
                "Yed follows these hours for calls and follow-ups."}
              {step === "style" &&
                "Set the tone for customers and the team. You can change it later in Settings."}
              {step === "knowledge" &&
                "Prices, policies and FAQs help Yed answer well. Paste notes or upload a document. Both are optional."}
              {appSection?.description}
              {step === "channels" &&
                "Pick a channel to message Yed from, or to hear from it on. You can link more later."}
              {step === "proactive" &&
                "Both start off. Turn on check-ins and digests only if you want Yed to work on its own."}
              {step === "done" &&
                "You can change any of this later in Settings."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {step === "intro" ? (
            <ul className="flex flex-col gap-3">
              {INTRO_POINTS.map((point, index) => (
                <li
                  className="fill-mode-both flex animate-in gap-3 rounded-lg border border-border/60 px-4 py-3 text-sm fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none"
                  key={point}
                  style={{ animationDelay: `${(index + 1) * 150}ms` }}
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {step === "about" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="onboarding-name">Your name</Label>
              <Input
                autoComplete="name"
                autoFocus
                className="h-10 text-base sm:text-sm"
                id="onboarding-name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && name.trim()) {
                    saveAndNext();
                  }
                }}
                placeholder="e.g. Ama Mensah"
                value={name}
              />
            </div>
          ) : null}

          {step === "business" ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-business">Business name</Label>
                <Input
                  autoComplete="organization"
                  autoFocus
                  className="h-10 text-base sm:text-sm"
                  id="onboarding-business"
                  maxLength={120}
                  onChange={(event) => setBusinessName(event.target.value)}
                  placeholder="e.g. Pedal Works"
                  value={businessName}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-domain">Website (optional)</Label>
                <Input
                  autoComplete="url"
                  className="h-10 text-base sm:text-sm"
                  id="onboarding-domain"
                  maxLength={253}
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="e.g. pedalworks.com"
                  value={domain}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-industry">Industry</Label>
                <Input
                  className="h-10 text-base sm:text-sm"
                  id="onboarding-industry"
                  maxLength={120}
                  onChange={(event) => setIndustry(event.target.value)}
                  placeholder="e.g. Bicycle repair and retail"
                  value={industry}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-currency">Currency</Label>
                <Select
                  onValueChange={setCurrency}
                  value={currency || undefined}
                >
                  <SelectTrigger
                    className="h-10 w-full text-base sm:text-sm"
                    id="onboarding-currency"
                  >
                    <SelectValue placeholder="Choose a currency" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {currencyOptions(currency).map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-description">
                  What does the business do?
                </Label>
                <Textarea
                  className="h-44 resize-none text-base sm:text-sm"
                  id="onboarding-description"
                  maxLength={2000}
                  onChange={(event) =>
                    setBusinessDescription(event.target.value)
                  }
                  placeholder="e.g. We repair and sell bicycles, and offer weekend workshops. Tell Yed about your products, customers and what a good day looks like."
                  rows={8}
                  style={{ fieldSizing: "fixed" }}
                  value={businessDescription}
                />
                <p className="text-right text-muted-foreground text-xs tabular-nums">
                  {businessDescription.length}/2000
                </p>
              </div>
            </div>
          ) : null}

          {step === "hours" ? (
            <div className="flex flex-col gap-4">
              {hoursSaved ? null : (
                <p className="text-muted-foreground text-sm">
                  These are starting hours. Change them or press Next to confirm
                  them as your working hours.
                </p>
              )}
              <div className="flex flex-col gap-2">
                <Label>Time zone</Label>
                <Select onValueChange={setTimeZone} value={timeZone}>
                  <SelectTrigger className="h-10 w-full text-base sm:text-sm">
                    <SelectValue placeholder="Choose a time zone" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {zones.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/60">
                {WEEK_DAYS.map(([key, label]) => {
                  const day = week[key];
                  const isOpen = day !== null;
                  return (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                      key={key}
                    >
                      <button
                        aria-pressed={isOpen}
                        className="flex items-center gap-2 font-medium text-sm"
                        onClick={() =>
                          updateDay(
                            key,
                            isOpen ? null : { close: "17:00", open: "09:00" }
                          )
                        }
                        type="button"
                      >
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${isOpen ? "bg-foreground" : "bg-border"}`}
                        >
                          <span
                            className={`absolute top-0.5 size-4 rounded-full bg-background transition-transform ${isOpen ? "translate-x-4.5" : "translate-x-0.5"}`}
                          />
                        </span>
                        {label}
                      </button>
                      {isOpen && day ? (
                        <div className="flex items-center gap-2">
                          <Select
                            onValueChange={(value) =>
                              updateDay(key, { ...day, open: value })
                            }
                            value={day.open}
                          >
                            <SelectTrigger
                              aria-label={`${label} opens`}
                              className="h-8 w-[6.5rem] text-xs sm:text-sm"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-64">
                              {TIME_SLOTS.map((slot) => (
                                <SelectItem key={slot.value} value={slot.value}>
                                  {slot.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <span className="text-muted-foreground text-xs">
                            to
                          </span>
                          <Select
                            onValueChange={(value) =>
                              updateDay(key, { ...day, close: value })
                            }
                            value={day.close}
                          >
                            <SelectTrigger
                              aria-label={`${label} closes`}
                              className="h-8 w-[6.5rem] text-xs sm:text-sm"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-64">
                              {TIME_SLOTS.map((slot) => (
                                <SelectItem key={slot.value} value={slot.value}>
                                  {slot.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">
                          Closed
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {appSection ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {appSection.apps.map((app) => {
                const isConnected = connected.has(app.slug);
                return (
                  <li
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
                    key={app.slug}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <AppLogo
                        logo={initial.appLogos[app.slug]}
                        name={app.name}
                      />
                      <span className="truncate font-medium text-sm">
                        {app.name}
                      </span>
                    </span>
                    {isConnected ? (
                      <span className="shrink-0 text-muted-foreground text-xs">
                        Connected
                      </span>
                    ) : (
                      <Button
                        className="h-8 shrink-0 px-3 text-xs"
                        disabled={connecting !== null}
                        onClick={() => connectApp(app.slug)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {connecting === app.slug ? "Opening…" : "Connect"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {step === "style" ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <Label>Tone</Label>
                <div className="grid grid-cols-3 gap-2">
                  {TONE_OPTIONS.map((option) => (
                    <Button
                      key={option.value}
                      onClick={() => setTone(option.value)}
                      size="sm"
                      type="button"
                      variant={tone === option.value ? "default" : "outline"}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
                <p className="text-muted-foreground text-xs">
                  {TONE_OPTIONS.find((option) => option.value === tone)?.hint}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-languages">Languages</Label>
                <LanguagePicker
                  id="onboarding-languages"
                  onChange={setLanguages}
                  value={languages}
                />
                <p className="text-muted-foreground text-xs">
                  Choose every language your customers and team use. Yed will
                  reply in those languages.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-avoid">
                  Things Yed should never say or promise
                </Label>
                <Textarea
                  className="h-24 resize-none text-base sm:text-sm"
                  id="onboarding-avoid"
                  maxLength={500}
                  onChange={(event) => setAvoid(event.target.value)}
                  placeholder="e.g. A delivery date, or a discount"
                  rows={3}
                  style={{ fieldSizing: "fixed" }}
                  value={avoid}
                />
              </div>
            </div>
          ) : null}
          {step === "knowledge" ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-notes">Paste notes</Label>
                <Textarea
                  className="h-32 resize-none text-base sm:text-sm"
                  id="onboarding-notes"
                  maxLength={KNOWLEDGE_NOTES_MAX}
                  onChange={(event) => setKnowledgeText(event.target.value)}
                  placeholder="e.g. We close at 6 on Saturdays. Refunds are allowed within 30 days."
                  rows={5}
                  style={{ fieldSizing: "fixed" }}
                  value={knowledgeText}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="onboarding-file">Or upload a document</Label>
                <Input
                  accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
                  className="h-10 text-sm"
                  disabled={uploading}
                  id="onboarding-file"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) {
                      uploadKnowledge(file);
                    }
                  }}
                  type="file"
                />
                <p className="text-muted-foreground text-xs">
                  {uploading
                    ? "Adding the document…"
                    : "TXT, MD or PDF, up to 10 MB. Scanned PDFs without text cannot be read."}
                </p>
              </div>
            </div>
          ) : null}

          {step === "channels" ? (
            <ul className="flex flex-col gap-2">
              {CHANNELS.map((channel) => {
                const issued = codes[channel.provider];
                return (
                  <li
                    className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2.5"
                    key={channel.provider}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2.5">
                        <ChannelIcon
                          className="size-5 shrink-0"
                          provider={channel.provider}
                        />
                        <span className="font-medium text-sm">
                          {channel.name}
                        </span>
                      </span>
                      {issued ? null : (
                        <Button
                          className="h-8 px-3 text-xs"
                          disabled={codePending !== null}
                          onClick={() => getChannelCode(channel.provider)}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          {codePending === channel.provider
                            ? "Getting code…"
                            : "Get a code"}
                        </Button>
                      )}
                    </div>
                    {issued &&
                    (channel.provider === "telegram" ||
                      channel.provider === "imessage") ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-muted-foreground text-xs">
                          {channel.provider === "telegram"
                            ? "Open the bot and tap Start. The link is already in."
                            : "Open Messages. The Yed number and the link are filled in, so just send."}
                        </p>
                        <div>
                          <OpenChannelButton
                            code={issued.code}
                            imessageNumber={issued.imessageNumber}
                            provider={channel.provider}
                            telegramBot={issued.telegramBot}
                          />
                        </div>
                      </div>
                    ) : null}
                    {issued && channel.provider === "slack" ? (
                      <p className="text-muted-foreground text-xs">
                        Send{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {issued.code}
                        </span>{" "}
                        to Yed on {channel.name}. It expires{" "}
                        {new Date(issued.expiresAt).toLocaleTimeString(
                          "en-US",
                          {
                            hour: "numeric",
                            minute: "2-digit",
                          }
                        )}
                        .
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {step === "proactive" ? <ProactiveSettings /> : null}

          {step === "done" ? (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-border px-4 py-3 text-sm">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="truncate">{name.trim() || "Not set"}</dd>
                <dt className="text-muted-foreground">Business</dt>
                <dd className="truncate">{businessName.trim() || "Not set"}</dd>
                <dt className="text-muted-foreground">Industry</dt>
                <dd className="truncate">{industry.trim() || "Not set"}</dd>
                <dt className="text-muted-foreground">Currency</dt>
                <dd>{currency || "Not set"}</dd>
                {businessDescription.trim() ? (
                  <>
                    <dt className="text-muted-foreground">About</dt>
                    <dd className="line-clamp-2">
                      {businessDescription.trim()}
                    </dd>
                  </>
                ) : null}
                <dt className="text-muted-foreground">Website</dt>
                <dd className="truncate">{domain.trim() || "Not set"}</dd>
                <dt className="text-muted-foreground">Knowledge</dt>
                <dd>{knowledgeSummary(notesSaved, uploadedCount)}</dd>
                <dt className="text-muted-foreground">Time zone</dt>
                <dd className="truncate">{timeZone.replaceAll("_", " ")}</dd>
                <dt className="text-muted-foreground">Working hours</dt>
                <dd>{hoursSummary(week)}</dd>
                <dt className="text-muted-foreground">Apps</dt>
                <dd>{appsSummary(connected)}</dd>
                <dt className="text-muted-foreground">Channels</dt>
                <dd>{channelsSummary(codes)}</dd>
              </dl>
              {missing.length > 0 ? (
                <p className="text-muted-foreground text-sm">
                  Still missing: {missing.join(", ")}. You can add these later
                  in settings, and Yed will ask for them when it needs them.
                </p>
              ) : null}
            </>
          ) : null}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 border-border border-t px-5 py-4">
          {stepIndex > 0 ? (
            <Button
              disabled={saving}
              onClick={back}
              type="button"
              variant="ghost"
            >
              Back
            </Button>
          ) : (
            <span aria-hidden="true" />
          )}
          {step === "done" ? (
            <div className="flex items-center gap-2">
              <Button
                disabled={saving}
                onClick={finish}
                type="button"
                variant="outline"
              >
                Start using Yed
              </Button>
              <Button
                className="min-w-28"
                disabled={saving}
                onClick={talkToYed}
                type="button"
              >
                Talk to me
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                disabled={saving}
                onClick={next}
                type="button"
                variant="ghost"
              >
                Skip
              </Button>
              <Button
                className="min-w-28"
                disabled={saving || (step === "about" && !name.trim())}
                onClick={saveAndNext}
                type="button"
              >
                {saving ? "Saving…" : "Continue"}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
