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
import { formatCents } from "@/lib/voice/options";

type NumberRow = {
  agentId: string | null;
  e164: string;
  id: string;
  locality: string | null;
  priceCents: number;
  region: string | null;
};

type AgentOption = { id: string; name: string };

type SearchResult = {
  e164: string;
  locality: string | null;
  region: string | null;
};

type Quote = { priceCents: number };

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
  const { data } = useSWR<{
    numbers: NumberRow[];
    quote: Quote;
    webhookUrl: string;
  }>("/api/voice/numbers", fetcher);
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

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setSearching(true);
    try {
      const params = new URLSearchParams();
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
      await sendJson("/api/voice/numbers", "POST", number);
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

  async function repairWebhook(numberId: string) {
    setBusy(numberId);
    try {
      const response = await fetch(`/api/voice/numbers/${numberId}/webhook`, {
        method: "POST",
      });
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        toast.error(json.error ?? "The webhook could not be set.");
        return;
      }
      toast.success("Inbound calls now go to the agent.");
      await refresh();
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
        {data?.webhookUrl ? <WebhookCard url={data.webhookUrl} /> : null}
        {numbers.length === 0 ? (
          <p className="rounded-2xl border border-border/70 border-dashed p-5 text-muted-foreground text-sm">
            You have no numbers yet. Search below to buy one.
          </p>
        ) : null}
        <ul className="grid gap-3 md:grid-cols-2">
          {numbers.map((number) => (
            <li
              className="flex flex-col gap-3 rounded-2xl border border-border/70 p-4"
              key={number.id}
            >
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                  <NumberGlyph className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-mono font-medium text-base tracking-tight">
                    {number.e164}
                  </p>
                  <p className="truncate text-muted-foreground text-xs">
                    {[number.locality, number.region]
                      .filter(Boolean)
                      .join(", ") || "United States"}{" "}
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
                </select>
                <Button
                  className="min-h-11"
                  disabled={busy === number.id}
                  onClick={() => repairWebhook(number.id)}
                  type="button"
                  variant="outline"
                >
                  Fix webhook
                </Button>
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
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 border-border/60 border-t pt-6">
        <div>
          <h2 className="font-medium">Get a number</h2>
          <p className="text-muted-foreground text-sm">
            US local numbers
            {monthly
              ? `, ${formatCents(monthly)} a month including our fee`
              : ""}
            .
          </p>
        </div>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={search}
        >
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
              placeholder="e.g. 415"
              value={areaCode}
            />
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
            <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70">
              {results.map((number) => (
                <li
                  className="flex items-center gap-3 px-4 py-3"
                  key={number.e164}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm">{number.e164}</p>
                    <p className="truncate text-muted-foreground text-xs">
                      {[number.locality, number.region]
                        .filter(Boolean)
                        .join(", ") || "United States"}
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

// The address to paste into Twilio for a number's inbound calls.
function WebhookCard({ url }: { url: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/70 p-4">
      <p className="font-medium text-sm">Inbound calls webhook</p>
      <p className="text-muted-foreground text-xs">
        Numbers bought here are set up automatically. For a number managed in
        Twilio, open its Voice settings, set "A call comes in" to Webhook with
        POST, and paste this address.
      </p>
      <div className="flex min-w-0 gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3 py-2 text-xs">
          {url}
        </code>
        <Button
          className="min-h-11 shrink-0"
          onClick={() => {
            navigator.clipboard.writeText(url).then(
              () => toast.success("Webhook address copied."),
              () => toast.error("Could not copy. Select the address instead.")
            );
          }}
          type="button"
          variant="outline"
        >
          Copy
        </Button>
      </div>
    </div>
  );
}
