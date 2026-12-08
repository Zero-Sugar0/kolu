// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form; it re-renders only while open.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CHECK_IN_OPTIONS,
  type CheckInFrequency,
  DEFAULT_PREFERENCES,
  DIGEST_OPTIONS,
  type DigestFrequency,
  type ProactivePreferences,
} from "@/lib/proactive/preferences";
import { fetcher } from "@/lib/utils";

// How actively the business teammate works on the owner's behalf. Every option
// is open for now; plan limits will narrow these later.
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
    <ProactiveForm
      initial={data}
      onSaved={(prefs) => mutate(prefs, { revalidate: false })}
    />
  );
}

function ProactiveForm({
  initial,
  onSaved,
}: {
  initial: ProactivePreferences;
  onSaved: (prefs: ProactivePreferences) => void;
}) {
  const [checkIn, setCheckIn] = useState<CheckInFrequency>(
    initial.checkInFrequency ?? DEFAULT_PREFERENCES.checkInFrequency
  );
  const [digest, setDigest] = useState<DigestFrequency>(
    initial.digestFrequency ?? DEFAULT_PREFERENCES.digestFrequency
  );
  const [saving, setSaving] = useState(false);

  const draft: ProactivePreferences = {
    checkInFrequency: checkIn,
    digestFrequency: digest,
  };
  const unchanged =
    draft.checkInFrequency === initial.checkInFrequency &&
    draft.digestFrequency === initial.digestFrequency;

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/proactive", {
        body: JSON.stringify(draft),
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
      toast.success("Proactive settings saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <p className="text-muted-foreground text-sm">
        {checkIn === "off" && digest === "off"
          ? "Proactive work is off. Choose an option below to turn it on, or ask your teammate to."
          : "Proactive work is on for the options you chose."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="proactive-check-in">Check on my work</Label>
          <Select
            onValueChange={(value) => setCheckIn(value as CheckInFrequency)}
            value={checkIn}
          >
            <SelectTrigger
              className="h-10 w-full text-base sm:text-sm"
              id="proactive-check-in"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHECK_IN_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            How often your teammate looks at open tasks and missions and follows
            up where needed.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="proactive-digest">Send me a digest</Label>
          <Select
            onValueChange={(value) => setDigest(value as DigestFrequency)}
            value={digest}
          >
            <SelectTrigger
              className="h-10 w-full text-base sm:text-sm"
              id="proactive-digest"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIGEST_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            A summary of what was done, what is waiting on you, and what comes
            next.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-4">
        <p className="text-xs text-muted-foreground">
          Money, deletions and public posts always ask you first.
        </p>
        <Button disabled={saving || unchanged} type="submit">
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
