// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { NumberGlyph } from "@/components/voice/voice-icons";
import { cn, fetcher } from "@/lib/utils";
import {
  areaCodePlaceholder,
  DEFAULT_NUMBER_COUNTRY,
  NUMBER_COUNTRIES,
  NUMBER_COUNTRY_OPTION_LABEL,
  type NumberCountry,
  type NumberKind,
  numberCountryLabel,
  numberKindFromE164,
  numberKindLabel,
  parseNumberCountry,
} from "@/lib/voice/number-country";
import { formatCents } from "@/lib/voice/options";

type NumberRow = {
  agentId: string | null;
  country?: string | null;
  e164: string;
  id: string;
  locality: string | null;
  priceCents: number;
  region: string | null;
};

type AgentOption = { id: string; name: string };

type SearchResult = {
  country: NumberCountry;
  e164: string;
  kind: NumberKind;
  locality: string | null;
  region: string | null;
};

type Quote = { country?: NumberCountry; kind?: NumberKind; priceCents: number };

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function ownedCountry(value: string | null | undefined): NumberCountry {
  return parseNumberCountry(value) ?? DEFAULT_NUMBER_COUNTRY;
}

function locationLine(input: {
  country: NumberCountry;
  kind?: NumberKind;
  locality: string | null;
  region: string | null;
}): string {
  const place = [input.locality, input.region].filter(Boolean).join(", ");
  const country = numberCountryLabel(input.country);
  if (place) {
    return `${place} · ${country}`;
  }
  if (input.kind === "tollFree") {
    return `Toll-free · ${country}`;
  }
  return country;
}

async function sendJson(
  url: string,
  method: "DELETE" | "PATCH" | "POST",
  body?: unknown
) {
  const response = await fetch(url, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method,
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(json.error ?? "Something went wrong");
  }
  return json;
}

export function NumbersPanel() {
  const refresh = useVoiceRefresh();
  const [country, setCountry] = useState<NumberCountry>(DEFAULT_NUMBER_COUNTRY);
  const { data } = useSWR<{ numbers: NumberRow[]; quote: Quote }>(
    `/api/voice/numbers?country=${country}`,
    fetcher
  );
  const { data: agentData } = useSWR<{ agents: AgentOption[] }>(
    "/api/voice/agents",
    fetcher
  );
  const [areaCode, setAreaCode] = useState("");
  const [contains, setContains] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const numbers = data?.numbers ?? [];
  const agents = agentData?.agents ?? [];
  const monthly = quote?.priceCents ?? data?.quote.priceCents;
  const quoteKind = quote?.kind ?? data?.quote.kind ?? "local";

  function changeCountry(next: NumberCountry) {
    setCountry(next);
    setAreaCode("");
    setResults(null);
    setQuote(null);
  }

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setSearching(true);
    try {
      const params = new URLSearchParams({ country });
      if (areaCode) {
        params.set("areaCode", areaCode);
      }
      if (contains) {
        params.set("contains", contains);
      }
      const response = await fetch(`/api/voice/numbers/search?${params}`);
      const json = (await response.json()) as {
        error?: string;
        numbers?: SearchResult[];
        quote?: Quote;
      };
      if (!response.ok) {
        throw new Error(json.error ?? "Numbers could not be searched.");
      }
      setResults(json.numbers ?? []);
      setQuote(json.quote ?? null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Numbers could not be searched."
      );
    } finally {
      setSearching(false);
    }
  }

  async function buy(number: SearchResult) {
    setBusy(number.e164);
    try {
      await sendJson("/api/voice/numbers", "POST", {
        country: number.country,
        e164: number.e164,
        locality: number.locality,
        region: number.region,
      });
      toast.success(
        `${number.e164} is yours. Give it to an agent to start taking calls.`
      );
      setResults(null);
      refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "That number could not be bought."
      );
    } finally {
      setBusy(null);
    }
  }

  async function assign(numberId: string, agentId: string) {
    setBusy(numberId);
    try {
      await sendJson(`/api/voice/numbers/${numberId}`, "PATCH", {
        agentId: agentId || null,
      });
      toast.success(agentId ? "Number assigned." : "Number unassigned.");
      refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The number could not be assigned."
      );
    } finally {
      setBusy(null);
    }
  }

  async function release(numberId: string) {
    setBusy(numberId);
    try {
      await sendJson(`/api/voice/numbers/${numberId}`, "DELETE");
      toast.success("Number released.");
      setConfirming(null);
      refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The number could not be released."
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Phone numbers" className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="font-medium">Your numbers</h2>
          <p className="text-muted-foreground text-sm">
            Each number is answered by the agent you assign to it.
          </p>
        </div>
        {numbers.length === 0 ? (
          <p className="rounded-xl border border-border border-dashed p-5 text-muted-foreground text-sm">
            You have no numbers yet. Search below to buy one.
          </p>
        ) : null}
        <ul className="grid gap-3 md:grid-cols-2">
          {numbers.map((number) => {
            const owned = ownedCountry(number.country);
            return (
              <li
                className="flex flex-col gap-3 rounded-xl border border-border p-4"
                key={number.id}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <NumberGlyph className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono font-medium text-base tracking-tight">
                        {number.e164}
                      </p>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-[11px] text-muted-foreground tracking-wide">
                        {owned}
                      </span>
                    </div>
                    <p className="truncate text-muted-foreground text-xs">
                      {locationLine({
                        country: owned,
                        kind: numberKindFromE164(number.e164),
                        locality: number.locality,
                        region: number.region,
                      })}{" "}
                      · {formatCents(number.priceCents)} a month
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <select
                    aria-label={`Agent for ${number.e164}`}
                    className={cn(selectClass, "sm:flex-1")}
                    disabled={busy === number.id}
                    onChange={(event) => assign(number.id, event.target.value)}
                    value={number.agentId ?? ""}
                  >
                    <option value="">Not assigned</option>
                    {agents.map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name}
                      </option>
                    ))}
                  </select>{" "}
                  {confirming === number.id ? (
                    <div className="flex gap-2">
                      <Button
                        className="min-h-11 flex-1 sm:flex-none"
                        disabled={busy === number.id}
                        onClick={() => release(number.id)}
                        type="button"
                        variant="destructive"
                      >
                        Confirm release
                      </Button>
                      <Button
                        className="min-h-11"
                        onClick={() => setConfirming(null)}
                        type="button"
                        variant="ghost"
                      >
                        Keep
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="min-h-11"
                      onClick={() => setConfirming(number.id)}
                      type="button"
                      variant="ghost"
                    >
                      Release
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-3 border-border border-t pt-6">
        <div>
          <h2 className="font-medium">Get a number</h2>
          <p className="text-muted-foreground text-sm">
            {numberKindLabel(quoteKind)} numbers in{" "}
            {numberCountryLabel(country)}
            {monthly
              ? `, ${formatCents(monthly)} a month including our fee`
              : ""}
            . Search a toll-free area code such as 800 to see toll-free numbers.
          </p>
        </div>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1.2fr)_1fr_1fr_auto] lg:items-end"
          onSubmit={search}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="voice-country">Country</Label>
            <select
              className={selectClass}
              id="voice-country"
              onChange={(event) => {
                const next = parseNumberCountry(event.target.value);
                if (next) {
                  changeCountry(next);
                }
              }}
              value={country}
            >
              {NUMBER_COUNTRIES.map((code) => (
                <option key={code} value={code}>
                  {NUMBER_COUNTRY_OPTION_LABEL[code]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="voice-area-code">Area code</Label>
            <Input
              autoComplete="off"
              id="voice-area-code"
              inputMode="numeric"
              maxLength={3}
              onChange={(event) =>
                setAreaCode(event.target.value.replace(/\D/g, ""))
              }
              placeholder={areaCodePlaceholder(country)}
              value={areaCode}
            />
            <p className="text-muted-foreground text-xs">
              {areaCodePlaceholder(country)}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="voice-contains">Contains</Label>
            <Input
              autoComplete="off"
              id="voice-contains"
              maxLength={10}
              onChange={(event) => setContains(event.target.value)}
              placeholder="e.g. 2026"
              value={contains}
            />
          </div>
          <Button className="min-h-11" disabled={searching} type="submit">
            {searching ? "Searching…" : "Search"}
          </Button>
        </form>

        {results ? (
          results.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No numbers matched. Try another area code.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-xl border border-border">
              {results.map((number) => (
                <li
                  className="flex items-center gap-3 px-4 py-3"
                  key={number.e164}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm">{number.e164}</p>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-[11px] text-muted-foreground tracking-wide">
                        {number.country}
                      </span>
                    </div>
                    <p className="truncate text-muted-foreground text-xs">
                      {locationLine(number)}
                    </p>
                  </div>
                  <Button
                    className="min-h-11"
                    disabled={busy === number.e164}
                    onClick={() => buy(number)}
                    type="button"
                  >
                    Buy {quote ? formatCents(quote.priceCents) : ""}
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </section>
  );
}
