// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this small control.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { fetcher } from "@/lib/utils";

// Every time zone the browser knows. The owner picks their own; nothing is set for them.
const ZONES: string[] = (() => {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC"];
  }
})();

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

// Small control on the Calls page. Calls only go out in the owner's own hours,
// so the owner sets their time zone here, from a list.
export function TimeZoneButton() {
  const { data, mutate } = useSWR<{ timeZone: string | null }>(
    "/api/voice/time-zone",
    fetcher
  );
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const current = data?.timeZone ?? null;

  async function save() {
    setBusy(true);
    try {
      const response = await fetch("/api/voice/time-zone", {
        body: JSON.stringify({ timeZone: draft }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
      if (!response.ok) {
        toast.error("That time zone could not be saved.");
        return;
      }
      await mutate();
      toast.success(`Time zone set to ${draft}.`);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-w-0">
      <Button
        className="min-h-11 w-full min-w-0 justify-start sm:w-auto"
        onClick={() => {
          setDraft(current ?? "");
          setOpen((value) => !value);
        }}
        type="button"
        variant="outline"
      >
        <span className="truncate">
          {current ? `Zone: ${current}` : "Set time zone"}
        </span>
      </Button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 flex w-72 max-w-[90vw] flex-col gap-2 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg">
          <label className="font-medium text-sm" htmlFor="voice-time-zone">
            Your time zone
          </label>
          <select
            className={selectClass}
            id="voice-time-zone"
            onChange={(event) => setDraft(event.target.value)}
            value={draft}
          >
            <option value="">Choose a time zone</option>
            {ZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
          <p className="text-muted-foreground text-xs">
            Calls only go out between 8:00 and 21:00 in this time zone.
          </p>
          <Button
            className="min-h-11"
            disabled={!draft || busy}
            onClick={save}
            type="button"
          >
            Save time zone
          </Button>
        </div>
      ) : null}
    </div>
  );
}
