"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/lib/billing/plans";

type Plan = (typeof PLANS)[number];

export function PlanChoices() {
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = useCallback(async (plan: PlanId) => {
    setBusy(plan);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        body: JSON.stringify({ plan }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const body = (await response.json()) as { error?: string; url?: string };
      if (!(response.ok && body.url)) {
        setError(body.error ?? "Could not start checkout.");
        setBusy(null);
        return;
      }
      window.location.href = body.url;
    } catch {
      setError(
        "Could not start checkout. Check your connection and try again."
      );
      setBusy(null);
    }
  }, []);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium text-sm">Plans</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            anyBusy={busy !== null}
            busy={busy === plan.id}
            key={plan.id}
            onChoose={choose}
            plan={plan}
          />
        ))}
      </div>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function PlanCard({
  anyBusy,
  busy,
  onChoose,
  plan,
}: {
  anyBusy: boolean;
  busy: boolean;
  onChoose: (plan: PlanId) => void;
  plan: Plan;
}) {
  const handleClick = useCallback(() => onChoose(plan.id), [onChoose, plan.id]);
  return (
    <article
      className="flex flex-col gap-2 rounded-lg border border-border/60 p-3"
      data-testid={`plan-${plan.id}`}
    >
      <h3 className="font-semibold text-base">{plan.name}</h3>
      <p className="font-semibold text-2xl tabular-nums">
        ${plan.priceUsd}
        <span className="ml-1 font-normal text-muted-foreground text-xs">
          / month
        </span>
      </p>
      <p className="text-muted-foreground text-xs">{plan.blurb}</p>
      <Button
        className="mt-auto"
        disabled={anyBusy}
        onClick={handleClick}
        size="sm"
        type="button"
      >
        {busy ? "Opening checkout…" : `Choose ${plan.name}`}
      </Button>
    </article>
  );
}
