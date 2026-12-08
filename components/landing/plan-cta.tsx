"use client";

import { MoveUpRightIcon } from "lucide-react";
import { useCallback, useState } from "react";
import type { PlanId } from "@/lib/billing/plans";

// Starts checkout for a plan. Signed-in owners go straight to the payment page.
// Everyone else is sent to sign up first.
export function PlanCta({ plan }: { plan: PlanId | "test" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        body: JSON.stringify({ plan }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (response.status === 401 || response.status === 403) {
        window.location.assign("/register");
        return;
      }
      const body = (await response.json()) as { error?: string; url?: string };
      if (!(response.ok && body.url)) {
        setError(body.error ?? "Could not start checkout. Try again.");
        setBusy(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError(
        "Could not start checkout. Check your connection and try again."
      );
      setBusy(false);
    }
  }, [plan]);

  return (
    <>
      <button
        className="pricing-plan-cta"
        disabled={busy}
        onClick={choose}
        type="button"
      >
        {busy ? "Opening checkout…" : "Choose this plan"}{" "}
        <MoveUpRightIcon aria-hidden="true" size={15} />
      </button>
      {error ? (
        <p className="pricing-overage" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
