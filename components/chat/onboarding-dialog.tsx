// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short multi-step form; it re-renders only while open.
"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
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
import {
  parseWeekHours,
  serializeWeekHours,
  WEEK_DAYS,
  type WeekDay,
  type WeekHours,
} from "@/lib/voice/business";

export type OnboardingInitial = {
  businessDescription: string;
  businessName: string;
  hours: string;
  name: string;
  timeZone: string;
};

const STEPS = ["about", "business", "hours", "done"] as const;
type Step = (typeof STEPS)[number];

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

export function OnboardingDialog({ initial }: { initial: OnboardingInitial }) {
  const [open, setOpen] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(initial.name);
  const [businessName, setBusinessName] = useState(initial.businessName);
  const [businessDescription, setBusinessDescription] = useState(
    initial.businessDescription
  );
  const [timeZone, setTimeZone] = useState(
    initial.timeZone || detectedTimeZone()
  );
  const [week, setWeek] = useState<WeekHours>(() =>
    parseWeekHours(initial.hours)
  );

  const zones = useMemo(() => timeZoneOptions(timeZone), [timeZone]);
  const step: Step = STEPS[stepIndex] ?? "done";

  function next() {
    setStepIndex((index) => Math.min(index + 1, STEPS.length - 1));
  }

  async function saveAndNext() {
    setSaving(true);
    const body = stepBody(step);
    const ok = body ? await postStep(body) : true;
    setSaving(false);
    if (ok) {
      next();
    }
  }

  async function finish() {
    setSaving(true);
    const ok = await postStep({ complete: true });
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

  function stepBody(current: Step): Record<string, unknown> | null {
    if (current === "about") {
      return name.trim() ? { name: name.trim() } : null;
    }
    if (current === "business") {
      return {
        business: {
          description: businessDescription.trim() || undefined,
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
    return null;
  }

  function updateDay(day: WeekDay, value: WeekHours[WeekDay]) {
    setWeek((prev) => ({ ...prev, [day]: value }));
  }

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
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-2rem)] flex-col gap-4 overflow-hidden p-0 sm:max-w-md">
        <div className="flex flex-col gap-1 border-border/60 border-b px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div aria-hidden="true" className="flex gap-1.5">
              {STEPS.map((item, index) => (
                <span
                  className={`h-1 w-6 rounded-full ${index <= stepIndex ? "bg-foreground" : "bg-border"}`}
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
          <DialogHeader className="gap-1 text-left">
            <DialogTitle className="text-lg">
              {step === "about" && "Welcome. What should we call you?"}
              {step === "business" && "Tell us about your business"}
              {step === "hours" && "When does your business work?"}
              {step === "done" && "You're all set"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              {step === "about" && "Kolu uses your name when it talks to you."}
              {step === "business" &&
                "Kolu uses this when it answers calls and works for you."}
              {step === "hours" &&
                "Kolu follows these hours for calls and follow-ups."}
              {step === "done" &&
                "You can change any of this later in Settings."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5">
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
                <Label htmlFor="onboarding-description">
                  What does the business do?
                </Label>
                <Textarea
                  className="min-h-24 text-base sm:text-sm"
                  id="onboarding-description"
                  maxLength={2000}
                  onChange={(event) =>
                    setBusinessDescription(event.target.value)
                  }
                  placeholder="e.g. We repair and sell bicycles, and offer weekend workshops."
                  rows={3}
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
                              className="h-9 w-[7.25rem] text-base sm:text-sm"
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
                              className="h-9 w-[7.25rem] text-base sm:text-sm"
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

          {step === "done" ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border border-border/60 px-4 py-3 text-sm">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="truncate">{name.trim() || "Not set"}</dd>
              <dt className="text-muted-foreground">Business</dt>
              <dd className="truncate">{businessName.trim() || "Not set"}</dd>
              <dt className="text-muted-foreground">Time zone</dt>
              <dd className="truncate">{timeZone.replaceAll("_", " ")}</dd>
            </dl>
          ) : null}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 border-border/60 border-t px-5 py-4">
          {step === "done" ? (
            <Button
              className="ml-auto w-full sm:w-auto"
              disabled={saving}
              onClick={finish}
              type="button"
            >
              Start using Kolu
            </Button>
          ) : (
            <>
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
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
