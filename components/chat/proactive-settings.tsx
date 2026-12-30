// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline in this short form; it re-renders only while open.
"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  normaliseCheckInDays,
  normaliseCheckInTimes,
} from "@/lib/agent-runs/check-in-slots";
import {
  DEFAULT_PREFERENCES,
  MAX_TIMES,
  type ProactivePreferences,
  SCHEDULE_PRESETS,
} from "@/lib/proactive/preferences";
import { fetcher } from "@/lib/utils";

// Days in the order people read a week, with their ISO weekday numbers.
const DAYS = [
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
  { label: "Sun", value: 7 },
];

// How the agent checks on the owner's open work: any number of times, on chosen days.
export function ProactiveSettings() {
  const { data, mutate } = useSWR<ProactivePreferences>(
    "/api/proactive",
    fetcher
  );
  if (!data) {
    return (
      <p className="text-muted-foreground text-sm">Loading your settings…</p>
    );
  }
  return (
    <ScheduleForm
      initial={data}
      onSaved={(prefs) => mutate(prefs, { revalidate: false })}
    />
  );
}

function sameSchedule(a: ProactivePreferences, b: ProactivePreferences) {
  return (
    a.checkInTimes.join(",") === b.checkInTimes.join(",") &&
    a.checkInDays.join(",") === b.checkInDays.join(",") &&
    a.autoMemoryEnabled === b.autoMemoryEnabled
  );
}

function nextFreeTime(times: string[]): string {
  for (let hour = 8; hour < 23; hour += 1) {
    for (const minute of ["00", "15", "30", "45"]) {
      const candidate = `${String(hour).padStart(2, "0")}:${minute}`;
      if (!times.includes(candidate)) {
        return candidate;
      }
    }
  }
  return "12:00";
}

function ScheduleForm({
  initial,
  onSaved,
}: {
  initial: ProactivePreferences;
  onSaved: (prefs: ProactivePreferences) => void;
}) {
  const [times, setTimes] = useState<string[]>(
    initial.checkInTimes ?? DEFAULT_PREFERENCES.checkInTimes
  );
  const [days, setDays] = useState<number[]>(
    initial.checkInDays ?? DEFAULT_PREFERENCES.checkInDays
  );
  const [autoMemoryEnabled, setAutoMemoryEnabled] = useState(
    initial.autoMemoryEnabled ?? DEFAULT_PREFERENCES.autoMemoryEnabled
  );
  const [saving, setSaving] = useState(false);

  const draft: ProactivePreferences = {
    autoMemoryEnabled,
    checkInDays: days,
    checkInTimes: times,
  };
  const current: ProactivePreferences = {
    autoMemoryEnabled:
      initial.autoMemoryEnabled ?? DEFAULT_PREFERENCES.autoMemoryEnabled,
    checkInDays: initial.checkInDays ?? DEFAULT_PREFERENCES.checkInDays,
    checkInTimes: initial.checkInTimes ?? DEFAULT_PREFERENCES.checkInTimes,
  };
  const changed = !sameSchedule(draft, current);
  const valid =
    normaliseCheckInTimes(times) !== null &&
    normaliseCheckInDays(days) !== null;

  function setTimeAt(index: number, value: string) {
    setTimes((list) => list.map((time, i) => (i === index ? value : time)));
  }

  function removeTime(index: number) {
    setTimes((list) => list.filter((_, i) => i !== index));
  }

  function addTime() {
    setTimes((list) => [...list, nextFreeTime(list)]);
  }

  function toggleDay(value: number) {
    setDays((list) =>
      list.includes(value)
        ? list.filter((day) => day !== value)
        : [...list, value].sort((a, b) => a - b)
    );
  }

  async function save() {
    if (!valid) {
      toast.error(
        "Check the times and days. Each time needs a quarter hour, and at least one day must be chosen."
      );
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/proactive", {
        body: JSON.stringify({
          autoMemoryEnabled,
          checkInDays: normaliseCheckInDays(days),
          checkInTimes: normaliseCheckInTimes(times),
        }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        toast.error(body.error ?? "Your settings could not be saved.");
        return;
      }
      onSaved(draft);
      toast.success("Schedule saved.");
    } catch {
      toast.error("Your settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label>Start from</Label>
        <div className="flex flex-wrap gap-2">
          {SCHEDULE_PRESETS.map((preset) => (
            <Button
              key={preset.label}
              onClick={() => setTimes([...preset.times])}
              size="sm"
              type="button"
              variant="outline"
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Check-in times</Label>
        {times.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Off. Add a time to have the agent check on your open work.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {times.map((time, index) => (
              // Rows are only added or removed, never reordered, so the position is a stable key.
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are added and removed, not reordered
              <li className="flex items-center gap-2" key={`${index}-${time}`}>
                <input
                  aria-label={`Check-in time ${index + 1}`}
                  className="h-9 rounded-md border border-border/70 bg-background px-3 text-sm tabular-nums"
                  onChange={(event) => setTimeAt(index, event.target.value)}
                  step={900}
                  type="time"
                  value={time}
                />
                <Button
                  aria-label={`Remove ${time}`}
                  onClick={() => removeTime(index)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <XIcon aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div>
          <Button
            disabled={times.length >= MAX_TIMES}
            onClick={addTime}
            size="sm"
            type="button"
            variant="outline"
          >
            <PlusIcon aria-hidden className="size-4" /> Add a time
          </Button>
          {times.length >= MAX_TIMES ? (
            <p className="mt-2 text-muted-foreground text-xs">
              You can have up to {MAX_TIMES} times a day.
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>On these days</Label>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((day) => {
            const selected = days.includes(day.value);
            return (
              <Button
                aria-pressed={selected}
                key={day.value}
                onClick={() => toggleDay(day.value)}
                size="sm"
                type="button"
                variant={selected ? "default" : "outline"}
              >
                {day.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="auto-memory">Automatic memory</Label>
        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="auto-memory"
        >
          <input
            checked={autoMemoryEnabled}
            id="auto-memory"
            onChange={(event) => setAutoMemoryEnabled(event.target.checked)}
            type="checkbox"
          />
          Save durable facts from finished conversations. You can delete them on
          the Memory tab.
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 border-border/70 border-t pt-4">
        <p className="text-muted-foreground text-xs">
          Times are in your time zone. Each check-in runs at most once.
        </p>
        <Button
          disabled={!changed || !valid || saving}
          onClick={save}
          type="button"
        >
          {saving ? "Saving…" : "Save schedule"}
        </Button>
      </div>
    </div>
  );
}
