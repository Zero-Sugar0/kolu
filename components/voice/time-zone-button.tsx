// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this small control.
"use client";

import { Check, Globe } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn, fetcher } from "@/lib/utils";

// Every time zone the browser knows. The owner picks their own; nothing is set for them.
const ZONES: string[] = (() => {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC"];
  }
})();

// One icon on the Calls page header. It opens the full list, with search, so
// the owner can pick their zone on any screen size.
export function TimeZoneButton() {
  const { data, mutate } = useSWR<{ timeZone: string | null }>(
    "/api/voice/time-zone",
    fetcher
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const current = data?.timeZone ?? null;

  // "new york" and "New_York" both find America/New_York.
  const zones = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/\s+/g, "_");
    return needle
      ? ZONES.filter((zone) => zone.toLowerCase().includes(needle))
      : ZONES;
  }, [query]);

  async function choose(zone: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/voice/time-zone", {
        body: JSON.stringify({ timeZone: zone }),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
      if (!response.ok) {
        toast.error("That time zone could not be saved.");
        return;
      }
      await mutate();
      toast.success(`Time zone set to ${zone}.`);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        aria-label={current ? `Time zone: ${current}` : "Set time zone"}
        className="size-11 shrink-0 rounded-full"
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
        size="icon"
        title={current ? `Time zone: ${current}` : "Set time zone"}
        type="button"
        variant="outline"
      >
        <Globe aria-hidden="true" className="size-5" />
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="flex max-h-[85dvh] flex-col gap-3 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Time zone</DialogTitle>
            <DialogDescription>
              {current ? `Currently ${current}. ` : "Choose yours to start. "}
              Calls only go out between 8:00 and 21:00 in this zone.
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Search time zones"
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search, e.g. Accra or New York"
            value={query}
          />
          <ul className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border/70">
            {zones.map((zone) => {
              const selected = zone === current;
              return (
                <li key={zone}>
                  <button
                    aria-pressed={selected}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                      selected && "font-medium text-foreground"
                    )}
                    disabled={busy}
                    onClick={() => choose(zone)}
                    type="button"
                  >
                    <span className="truncate">{zone}</span>
                    {selected ? (
                      <Check aria-hidden="true" className="size-4 shrink-0" />
                    ) : null}
                  </button>
                </li>
              );
            })}
            {zones.length === 0 ? (
              <li className="p-3 text-muted-foreground text-sm">
                No time zone matches that search.
              </li>
            ) : null}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
