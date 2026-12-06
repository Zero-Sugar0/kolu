// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form; it re-renders only while open.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetcher } from "@/lib/utils";
import type { BusinessFacts } from "@/lib/voice/business";

// The business the phone agents speak for. Every agent and every call reads
// these details, so they are entered once, here.
export function BusinessSettings() {
  const { data, mutate } = useSWR<BusinessFacts>(
    "/api/voice/business",
    fetcher
  );
  if (!data) {
    return (
      <p className="text-muted-foreground text-sm">Loading your business…</p>
    );
  }
  return (
    <BusinessForm
      initial={data}
      onSaved={(facts) => mutate(facts, { revalidate: false })}
    />
  );
}

function BusinessForm({
  initial,
  onSaved,
}: {
  initial: BusinessFacts;
  onSaved: (facts: BusinessFacts) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof BusinessFacts>(key: K, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/voice/business", {
        body: JSON.stringify(draft),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        toast.error(body.error ?? "The business details could not be saved.");
        return;
      }
      onSaved(draft);
      toast.success("Business details saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="mb-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
          Business
        </h2>
        <p className="mt-1 text-muted-foreground text-sm">
          Your phone agents use these details on every call. Enter them once.
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={save}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="business-name">Business name</Label>
          <Input
            id="business-name"
            maxLength={120}
            onChange={(event) => set("name", event.target.value)}
            placeholder="The name callers should hear, e.g. Pedal Works"
            required
            value={draft.name}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-description">What the business does</Label>
          <Textarea
            id="business-description"
            maxLength={2000}
            onChange={(event) => set("description", event.target.value)}
            placeholder="What you sell or offer, who you serve, and anything a caller may ask about."
            rows={4}
            value={draft.description}
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="business-hours">Opening hours</Label>
            <Textarea
              id="business-hours"
              maxLength={500}
              onChange={(event) => set("hours", event.target.value)}
              placeholder="Mon to Fri 9 to 5. Sat 10 to 2."
              rows={3}
              value={draft.hours}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="business-address">Address</Label>
            <Textarea
              id="business-address"
              maxLength={300}
              onChange={(event) => set("address", event.target.value)}
              placeholder="Street, city, and anything that helps find you."
              rows={3}
              value={draft.address}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-policies">Policies</Label>
          <Textarea
            id="business-policies"
            maxLength={3000}
            onChange={(event) => set("policies", event.target.value)}
            placeholder="Returns, refunds, deposits, cancellations, or pricing rules the agent may explain."
            rows={5}
            value={draft.policies}
          />
          <p className="text-muted-foreground text-xs">
            Agents explain these as you write them. They never promise anything
            the policy does not say.
          </p>
        </div>

        <div className="flex justify-stretch sm:justify-end">
          <Button
            className="w-full sm:w-auto"
            disabled={saving || !draft.name.trim()}
            type="submit"
          >
            {saving ? "Saving…" : "Save business"}
          </Button>
        </div>
      </form>
    </section>
  );
}
