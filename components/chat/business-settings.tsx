// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form; it re-renders only while open.
"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { HoursEditor } from "@/components/chat/hours-editor";
import { SearchSelect } from "@/components/chat/search-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { listCountries, resolveCountry } from "@/lib/geo/countries";
import { resolveSubdivision, subdivisionsFor } from "@/lib/geo/subdivisions";
import { fetcher } from "@/lib/utils";
import {
  type AddressParts,
  type BusinessFacts,
  formatAddress,
  parseWeekHours,
  serializeWeekHours,
} from "@/lib/voice/business";

// A fixed-height box that scrolls inside. field-sizing-fixed stops the box from
// growing with its text, which is what made long text push the page down.
const LONG_TEXT_CLASS =
  "field-sizing-fixed h-40 overflow-y-auto sm:h-48 whitespace-pre-wrap";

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

  function set<
    K extends
      | "name"
      | "description"
      | "hours"
      | "policies"
      | "domain"
      | "industry"
      | "currency",
  >(key: K, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function setAddress(parts: AddressParts) {
    setDraft((prev) => ({
      ...prev,
      address: formatAddress(parts),
      addressParts: parts,
    }));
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
      } & Partial<BusinessFacts>;
      if (!response.ok) {
        toast.error(body.error ?? "The business details could not be saved.");
        return;
      }
      // The server saves a cleaned version (for example the domain), so show that.
      onSaved({ ...draft, ...body });
      toast.success("Business details saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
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
          <Label htmlFor="business-domain">Website</Label>
          <Input
            id="business-domain"
            maxLength={253}
            onChange={(event) => set("domain", event.target.value)}
            placeholder="example.com"
            value={draft.domain}
          />
          <p className="text-muted-foreground text-xs">
            Research about the business starts at this domain. Enter the domain
            only, such as example.com.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-industry">Industry</Label>
          <Input
            id="business-industry"
            maxLength={120}
            onChange={(event) => set("industry", event.target.value)}
            placeholder="e.g. Bicycle repair and retail"
            value={draft.industry}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-currency">Currency</Label>
          <Input
            autoCapitalize="characters"
            id="business-currency"
            maxLength={3}
            onChange={(event) => set("currency", event.target.value)}
            placeholder="USD"
            value={draft.currency}
          />
          <p className="text-muted-foreground text-xs">
            The three-letter code for the currency you invoice and price in,
            such as USD or GHS.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-description">What the business does</Label>
          <Textarea
            className={LONG_TEXT_CLASS}
            id="business-description"
            maxLength={2000}
            onChange={(event) => set("description", event.target.value)}
            placeholder="What you sell or offer, who you serve, and anything a caller may ask about."
            rows={4}
            value={draft.description}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Opening hours</Label>
          <HoursEditor
            onChange={(week) => set("hours", serializeWeekHours(week))}
            value={parseWeekHours(draft.hours)}
          />
          <p className="text-muted-foreground text-xs">
            Leave a day closed to say it is not open.
          </p>
        </div>

        <AddressField onChange={setAddress} value={draft.addressParts} />

        <div className="flex flex-col gap-2">
          <Label htmlFor="business-policies">Policies</Label>
          <Textarea
            className={LONG_TEXT_CLASS}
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

// The address as one row. "Add address" opens a form with each part in its own box.
function AddressField({
  value,
  onChange,
}: {
  value: AddressParts;
  onChange: (parts: AddressParts) => void;
}) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState(value);
  const summary = formatAddress(value);
  const countries = listCountries();
  const resolvedCountry = resolveCountry(parts.country);
  const countryCode = resolvedCountry?.code ?? "";
  const stateOptions = subdivisionsFor(countryCode);
  const countryChoices = countries.map((country) => ({
    label: country.name,
    value: country.name,
  }));
  if (
    parts.country &&
    !countryChoices.some((choice) => choice.value === parts.country)
  ) {
    countryChoices.unshift({ label: parts.country, value: parts.country });
  }
  const stateChoices = stateOptions.map((state) => ({
    label: state,
    value: state,
  }));
  const resolvedState = resolveSubdivision(countryCode, parts.state);
  if (
    resolvedState &&
    !stateChoices.some((choice) => choice.value === resolvedState)
  ) {
    stateChoices.unshift({ label: resolvedState, value: resolvedState });
  }

  function update<K extends keyof AddressParts>(key: K, text: string) {
    setParts((prev) => ({ ...prev, [key]: text }));
  }

  function chooseCountry(country: string) {
    const next = resolveCountry(country);
    setParts((prev) => {
      const nextCode = next?.code ?? "";
      const nextStates = subdivisionsFor(nextCode);
      if (nextStates.length === 0) {
        return {
          ...prev,
          country: next?.name ?? country,
        };
      }
      const keptState = resolveSubdivision(nextCode, prev.state);
      return {
        ...prev,
        country: next?.name ?? country,
        state: nextStates.includes(keptState) ? keptState : "",
      };
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>Address</Label>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
        <p className="min-w-0 flex-1 truncate text-sm">
          {summary || (
            <span className="text-muted-foreground">No address yet</span>
          )}
        </p>
        <Popover
          onOpenChange={(next) => {
            if (next) {
              setParts(value);
            }
            setOpen(next);
          }}
          open={open}
        >
          <PopoverTrigger asChild>
            <Button size="sm" type="button" variant="outline">
              {summary ? (
                "Edit address"
              ) : (
                <>
                  <PlusIcon /> Add address
                </>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            avoidCollisions
            className="w-[min(26rem,calc(100vw-2rem))] max-h-[min(34rem,70dvh)] overflow-y-auto p-4"
            collisionPadding={16}
            side="bottom"
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="address-line1">Address line 1</Label>
                <Input
                  autoComplete="address-line1"
                  className="text-base"
                  id="address-line1"
                  maxLength={120}
                  onChange={(event) => update("line1", event.target.value)}
                  placeholder="Street and number"
                  value={parts.line1}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="address-line2">Address line 2</Label>
                <Input
                  autoComplete="address-line2"
                  className="text-base"
                  id="address-line2"
                  maxLength={120}
                  onChange={(event) => update("line2", event.target.value)}
                  placeholder="Suite, floor or building (optional)"
                  value={parts.line2}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="address-city">City</Label>
                  <Input
                    autoComplete="address-level2"
                    className="text-base"
                    id="address-city"
                    maxLength={80}
                    onChange={(event) => update("city", event.target.value)}
                    value={parts.city}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="address-state">State / region</Label>
                  {stateOptions.length > 0 ? (
                    <SearchSelect
                      emptyLabel="No matching state or region"
                      id="address-state"
                      onChange={(state) =>
                        update("state", resolveSubdivision(countryCode, state))
                      }
                      options={stateChoices}
                      placeholder="Choose a state or region"
                      searchPlaceholder="Search states…"
                      value={resolvedState}
                    />
                  ) : (
                    <Input
                      autoComplete="address-level1"
                      className="text-base"
                      id="address-state"
                      maxLength={80}
                      onChange={(event) => update("state", event.target.value)}
                      placeholder="Optional"
                      value={parts.state}
                    />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="address-zip">ZIP / postcode</Label>
                  <Input
                    autoComplete="postal-code"
                    className="text-base"
                    id="address-zip"
                    maxLength={20}
                    onChange={(event) => update("zip", event.target.value)}
                    value={parts.zip}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="address-country">Country</Label>
                  <SearchSelect
                    emptyLabel="No matching country"
                    id="address-country"
                    onChange={chooseCountry}
                    options={countryChoices}
                    placeholder="Choose a country"
                    searchPlaceholder="Search countries…"
                    value={resolvedCountry?.name ?? parts.country}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  onClick={() => setOpen(false)}
                  type="button"
                  variant="ghost"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    onChange(parts);
                    setOpen(false);
                  }}
                  type="button"
                >
                  Done
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
