// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in these short lists; each row re-renders cheaply.
"use client";

import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AgentsPanel } from "@/components/voice/agents-panel";
import { NumbersPanel } from "@/components/voice/numbers-panel";
import { PlaceCallSheet } from "@/components/voice/place-call-sheet";
import { TestCallButton } from "@/components/voice/test-call-button";
import { TimeZoneButton } from "@/components/voice/time-zone-button";
import {
  formatDuration,
  formatWhen,
  STATUS_LABEL,
  STATUS_TONE,
} from "@/components/voice/voice-format";
import {
  ActivityGlyph,
  AgentGlyph,
  InboundGlyph,
  NumberGlyph,
  OutboundGlyph,
} from "@/components/voice/voice-icons";
import { cn, fetcher } from "@/lib/utils";

type Tab = "activity" | "numbers" | "agents";

type CallRow = {
  agentName: string | null;
  direction: "inbound" | "outbound";
  durationSeconds: number | null;
  endedReason: string | null;
  fromNumber: string;
  id: string;
  messageCount: number;
  numberLabel: string | null;
  purpose: string | null;
  startedAt: string;
  status: string;
  toNumber: string;
  turnCount: number;
};

type CallDetail = {
  agentName: string | null;
  call: {
    durationSeconds: number | null;
    endedReason: string | null;
    messages: {
      at: string;
      callbackNumber: string | null;
      callerName: string;
      reason: string;
    }[];
    status: string;
    transcript: { at: string; role: "assistant" | "user"; text: string }[];
  };
  direction: "inbound" | "outbound";
  fromNumber: string;
  startedAt: string;
  toNumber: string;
};

const TABS: { id: Tab; label: string; Icon: typeof ActivityGlyph }[] = [
  { Icon: ActivityGlyph, id: "activity", label: "Activity" },
  { Icon: NumberGlyph, id: "numbers", label: "Numbers" },
  { Icon: AgentGlyph, id: "agents", label: "Agents" },
];

export function CallsPage() {
  const [tab, setTab] = useState<Tab>("activity");
  const [callOpen, setCallOpen] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-3 py-3 sm:gap-6 sm:px-5 sm:py-5 lg:px-8">
      <header className="flex min-w-0 flex-col gap-4 border-border/60 border-b pb-4 sm:flex-row sm:items-start sm:gap-3">
        <div className="flex min-w-0 items-start gap-3 sm:flex-1">
          <SidebarTrigger className="mt-0.5 size-8 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:bg-accent hover:text-foreground" />
          <div className="min-w-0">
            <h1 className="font-semibold text-2xl tracking-tight sm:text-[28px]">
              Calls
            </h1>
            <p className="mt-1 text-muted-foreground text-xs leading-5 sm:text-sm">
              Your phone agents, the numbers they answer on, and every call they
              have taken.
            </p>
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center sm:justify-end">
          <TimeZoneButton />
          <TestCallButton />
          <Button
            className="col-span-2 min-h-11 sm:col-span-1"
            onClick={() => setCallOpen(true)}
            type="button"
          >
            Place a call
          </Button>
        </div>
      </header>
      <PlaceCallSheet onOpenChange={setCallOpen} open={callOpen} />

      <div
        aria-label="Calls sections"
        className="grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1"
        role="tablist"
      >
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              aria-selected={active}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 font-medium text-sm transition-colors",
                active
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              key={id}
              onClick={() => setTab(id)}
              role="tab"
              type="button"
            >
              <Icon className="size-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {tab === "activity" ? (
        <ActivityPanel onOpenNumbers={() => setTab("numbers")} />
      ) : null}
      {tab === "numbers" ? <NumbersPanel /> : null}
      {tab === "agents" ? <AgentsPanel /> : null}
    </div>
  );
}

function ActivityPanel({ onOpenNumbers }: { onOpenNumbers: () => void }) {
  const { data, isLoading } = useSWR<{ calls: CallRow[] }>(
    "/api/voice/calls",
    fetcher
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const calls = data?.calls ?? [];

  return (
    <section aria-label="Call activity" className="flex flex-col gap-3">
      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading calls…</p>
      ) : null}
      {!isLoading && calls.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-border/70 border-dashed p-6">
          <p className="font-medium">No calls yet</p>
          <p className="text-muted-foreground text-sm">
            Buy a number and give it to an agent. Every call it takes will
            appear here, with the full transcript.
          </p>
          <Button
            onClick={onOpenNumbers}
            size="sm"
            type="button"
            variant="outline"
          >
            <NumberGlyph className="size-4" /> Get a number
          </Button>
        </div>
      ) : null}

      <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70">
        {calls.map((call) => {
          const Arrow =
            call.direction === "inbound" ? InboundGlyph : OutboundGlyph;
          const other =
            call.direction === "inbound" ? call.fromNumber : call.toNumber;
          return (
            <li key={call.id}>
              <button
                className="flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50"
                onClick={() => setOpenId(call.id)}
                type="button"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Arrow className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">
                    {other || "Unknown caller"}
                  </span>
                  <span className="block truncate text-muted-foreground text-xs">
                    {call.agentName ?? "No agent"} ·{" "}
                    {formatWhen(call.startedAt)}
                  </span>
                  {call.purpose ? (
                    <span className="block truncate text-muted-foreground text-xs">
                      {call.purpose}
                    </span>
                  ) : null}
                  {call.status === "failed" && call.endedReason ? (
                    <span className="block text-destructive text-xs">
                      Not placed: {call.endedReason}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs",
                      STATUS_TONE[call.status]
                    )}
                  >
                    {STATUS_LABEL[call.status] ?? call.status}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {formatDuration(call.durationSeconds)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <CallSheet callId={openId} onClose={() => setOpenId(null)} />
    </section>
  );
}

function CallSheet({
  callId,
  onClose,
}: {
  callId: string | null;
  onClose: () => void;
}) {
  const { data } = useSWR<CallDetail>(
    callId ? `/api/voice/calls/${callId}` : null,
    fetcher
  );
  const [tab, setTab] = useState<"outcome" | "transcript">("transcript");
  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open={Boolean(callId)}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md" side="right">
        <SheetHeader>
          <SheetTitle>
            {data
              ? data.direction === "inbound"
                ? data.fromNumber
                : data.toNumber
              : "Call"}
          </SheetTitle>
          <SheetDescription>
            {data
              ? `${data.agentName ?? "No agent"} · ${formatWhen(data.startedAt)}`
              : "Loading…"}
          </SheetDescription>
        </SheetHeader>
        {data ? (
          <div className="flex flex-col gap-5 px-4 pb-6">
            <div className="flex flex-wrap gap-2 text-xs">
              <span
                className={cn(
                  "rounded-full px-2 py-1",
                  STATUS_TONE[data.call.status]
                )}
              >
                {STATUS_LABEL[data.call.status] ?? data.call.status}
              </span>
              <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                {formatDuration(data.call.durationSeconds)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2" role="tablist">
              {(["transcript", "outcome"] as const).map((key) => (
                <Button
                  aria-selected={tab === key}
                  className="min-h-11"
                  key={key}
                  onClick={() => setTab(key)}
                  role="tab"
                  type="button"
                  variant={tab === key ? "default" : "outline"}
                >
                  {key === "transcript" ? "Transcript" : "Outcome"}
                </Button>
              ))}
            </div>

            {tab === "outcome" ? (
              <section className="flex flex-col gap-2">
                {data.call.messages.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    Nothing was recorded for this call yet.
                  </p>
                ) : null}
                {data.call.messages.map((message) => (
                  <div
                    className="rounded-xl border border-border/70 p-3 text-sm"
                    key={`${message.at}-${message.callerName}`}
                  >
                    <p className="font-medium">
                      {message.callerName === "Call outcome"
                        ? "Outcome"
                        : message.callerName}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {message.reason}
                    </p>
                    {message.callbackNumber ? (
                      <p className="mt-2 text-xs">
                        Call back: {message.callbackNumber}
                      </p>
                    ) : null}
                  </div>
                ))}
              </section>
            ) : (
              <section className="flex flex-col gap-2">
                {data.call.transcript.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No words were recorded for this call.
                  </p>
                ) : null}
                {data.call.transcript.map((turn) => (
                  <div
                    className={cn(
                      "flex",
                      turn.role === "user" ? "justify-start" : "justify-end"
                    )}
                    key={`${turn.at}-${turn.text.slice(0, 12)}`}
                  >
                    <p
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                        turn.role === "user"
                          ? "bg-muted"
                          : "bg-primary text-primary-foreground"
                      )}
                    >
                      {turn.text}
                    </p>
                  </div>
                ))}
              </section>
            )}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
