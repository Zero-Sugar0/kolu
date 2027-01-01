// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short control.
"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CreditActions({
  packs,
  upgradeHref = "/usage?tab=billing",
}: {
  packs: { credits: number; id: string }[];
  upgradeHref?: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(pack: string) {
    setBusy(pack);
    setError(null);
    try {
      const response = await fetch("/api/billing/topup", {
        body: JSON.stringify({ pack }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const body = (await response.json()) as { error?: string; url?: string };
      if (!(response.ok && body.url)) {
        setError(body.error ?? "Could not start checkout.");
        return;
      }
      window.location.href = body.url;
    } catch {
      setError("Could not start checkout.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {packs.map((pack) => (
          <Button
            disabled={busy !== null}
            key={pack.id}
            onClick={() => buy(pack.id)}
            size="sm"
            type="button"
            variant="outline"
          >
            Buy {pack.credits.toLocaleString("en-US")} credits
          </Button>
        ))}
        <Button asChild size="sm" type="button">
          <Link href={upgradeHref}>Upgrade plan</Link>
        </Button>
      </div>
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </div>
  );
}
