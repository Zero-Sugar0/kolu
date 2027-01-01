// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form.
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function OverageCapForm({ capCents }: { capCents: number | null }) {
  const [value, setValue] = useState(
    capCents === null ? "" : (capCents / 100).toFixed(2)
  );
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    setSaved(null);
    const response = await fetch("/api/billing/overage-cap", {
      body: JSON.stringify({
        capUsd: value.trim() === "" ? null : Number(value),
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Could not save the cap.");
      return;
    }
    setSaved("Saved.");
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-border/60 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        save().catch(() => setError("Could not save the cap."));
      }}
    >
      <label className="font-medium text-sm" htmlFor="overage-cap">
        Monthly overage spend cap
      </label>
      <p className="text-muted-foreground text-xs">
        Optional. When this cycle's overage reaches the cap, calls, meetings,
        browser time, and catalog lookups past the included amounts stop instead
        of billing more.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="h-9 w-32 rounded-md border border-border bg-background px-2 text-sm"
          id="overage-cap"
          inputMode="decimal"
          onChange={(event) => setValue(event.target.value)}
          placeholder="No cap"
          value={value}
        />
        <Button size="sm" type="submit">
          Save cap
        </Button>
      </div>
      {saved ? <p className="text-muted-foreground text-xs">{saved}</p> : null}
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </form>
  );
}
