// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline on purpose in this short form; it re-renders only while open.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { fetcher } from "@/lib/utils";

type AgentRow = { id: string; name: string };
type NumberRow = { agentId: string | null; e164: string; id: string };
type Limits = {
  dayLimit: number;
  dayUsed: number;
  hourLimit: number;
  hourUsed: number;
  window: { fromHour: number; timeZone: string | null; toHour: number };
};

const TEST_NUMBER_KEY = "kolu-voice-test-number";

// The brief for a test call. The agent introduces itself and answers a few questions,
// so the owner can hear how it sounds before it calls anyone else.
const TEST_BRIEF = {
  endWhen: "The owner says goodbye, or after about two minutes.",
  mustCollect: [] as string[],
  mustNotSay: ["Do not promise prices, bookings, or availability."],
  mustSay: [
    "Say this is a test call from the business's agent.",
    "Introduce yourself by name and say what you can help with.",
    "Answer one or two questions from the owner, then say goodbye.",
  ],
  purpose: "Test call to the owner, to check how the agent sounds and answers",
};

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

// Splits a box of lines into list items, one per line, dropping blanks.
function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function readSavedTestNumber(): string {
  try {
    return window.localStorage.getItem(TEST_NUMBER_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveTestNumber(value: string) {
  try {
    window.localStorage.setItem(TEST_NUMBER_KEY, value);
  } catch {
    // Private windows can block storage. The number is simply asked for again.
  }
}

export function PlaceCallSheet({
  onOpenChange,
  open,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const refresh = useVoiceRefresh();
  const { data: agentsData } = useSWR<{ agents: AgentRow[] }>(
    open ? "/api/voice/agents" : null,
    fetcher
  );
  const { data: numbersData } = useSWR<{ numbers: NumberRow[] }>(
    open ? "/api/voice/numbers" : null,
    fetcher
  );
  const { data: limits } = useSWR<Limits>(
    open ? "/api/voice/outbound-limits" : null,
    fetcher
  );
  const [testMode, setTestMode] = useState(false);
  const [agentId, setAgentId] = useState("");
  const [numberId, setNumberId] = useState("");
  const [to, setTo] = useState("");
  const [purpose, setPurpose] = useState("");
  const [mustSay, setMustSay] = useState("");
  const [mustCollect, setMustCollect] = useState("");
  const [mustNotSay, setMustNotSay] = useState("");
  const [endWhen, setEndWhen] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testNumber, setTestNumber] = useState(readSavedTestNumber);

  const agents = agentsData?.agents ?? [];
  const numbers = numbersData?.numbers ?? [];
  const destination = testMode ? testNumber : to;
  const canSubmit =
    !busy &&
    agentId &&
    numberId &&
    destination &&
    (testMode || purpose.trim()) &&
    confirmed;

  async function submit() {
    setBusy(true);
    setError(null);
    const brief = testMode
      ? TEST_BRIEF
      : {
          endWhen,
          mustCollect: lines(mustCollect),
          mustNotSay: lines(mustNotSay),
          mustSay: lines(mustSay),
          purpose: purpose.trim(),
        };
    try {
      const response = await fetch("/api/voice/calls/outbound", {
        body: JSON.stringify({
          agentId,
          brief,
          confirmed: true,
          numberId,
          to: destination.replace(/\s+/g, ""),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(json.error ?? "The call could not be placed.");
        await refresh();
        return;
      }
      if (testMode) {
        saveTestNumber(testNumber);
      }
      toast.success(
        testMode
          ? "Calling your phone now. Answer it to talk to the agent."
          : "Calling now. The call will appear in Activity."
      );
      await refresh();
      onOpenChange(false);
      setPurpose("");
      setTo("");
      setConfirmed(false);
    } catch {
      setError("The call could not be placed. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const zoneSet = Boolean(limits?.window.timeZone);

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {testMode ? "Call me to test" : "Place a call"}
          </SheetTitle>
          <SheetDescription>
            {testMode
              ? "The agent calls your phone. Answer it and talk to the agent, to hear how it sounds."
              : "The agent calls one number, says the disclosure first, and follows this brief."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-4">
          <Button
            className="min-h-11 w-full"
            onClick={() => setTestMode((value) => !value)}
            type="button"
            variant="outline"
          >
            {testMode ? "Back to a full call" : "Call me to test instead"}
          </Button>

          {limits ? (
            zoneSet ? (
              <p className="rounded-lg bg-muted/60 px-3 py-2 text-muted-foreground text-xs">
                Calls go out {limits.window.fromHour}:00 to{" "}
                {limits.window.toHour}:00 in {limits.window.timeZone}. Hour{" "}
                {limits.hourUsed} of {limits.hourLimit}, today {limits.dayUsed}{" "}
                of {limits.dayLimit}.
              </p>
            ) : (
              <p className="rounded-lg bg-muted/60 px-3 py-2 text-foreground text-xs">
                Set your time zone on this page first. Calls only go out in your
                local hours.
              </p>
            )
          ) : null}

          <div className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Agent</span>
            <select
              className={selectClass}
              onChange={(event) => setAgentId(event.target.value)}
              value={agentId}
            >
              <option value="">Choose an agent</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Call from</span>
            <select
              className={selectClass}
              onChange={(event) => setNumberId(event.target.value)}
              value={numberId}
            >
              <option value="">Choose a number</option>
              {numbers.map((number) => (
                <option key={number.id} value={number.id}>
                  {number.e164}
                </option>
              ))}
            </select>
          </div>

          {testMode ? (
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Your phone number</span>
              <Input
                className="min-h-11"
                inputMode="tel"
                onChange={(event) => setTestNumber(event.target.value)}
                placeholder="+15551234567"
                value={testNumber}
              />
              <span className="text-muted-foreground text-xs">
                Use the full number with the country code. It is remembered on
                this device.
              </span>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Number to call</span>
                <Input
                  className="min-h-11"
                  inputMode="tel"
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="+15551234567"
                  value={to}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Purpose</span>
                <Input
                  className="min-h-11"
                  maxLength={300}
                  onChange={(event) => setPurpose(event.target.value)}
                  placeholder="Remind the patient of Tuesday's appointment"
                  value={purpose}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Must say (one per line)</span>
                <Textarea
                  onChange={(event) => setMustSay(event.target.value)}
                  value={mustSay}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Must collect (one per line)</span>
                <Textarea
                  onChange={(event) => setMustCollect(event.target.value)}
                  value={mustCollect}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Must not say (one per line)</span>
                <Textarea
                  onChange={(event) => setMustNotSay(event.target.value)}
                  value={mustNotSay}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">End the call when</span>
                <Input
                  className="min-h-11"
                  maxLength={300}
                  onChange={(event) => setEndWhen(event.target.value)}
                  value={endWhen}
                />
              </div>
            </>
          )}

          <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border/70 p-3 text-sm">
            <input
              checked={confirmed}
              className="mt-1 size-4"
              onChange={(event) => setConfirmed(event.target.checked)}
              type="checkbox"
            />
            <span>
              {testMode
                ? "I want the agent to call my phone now. It opens by saying it is automated and for this business."
                : "I have checked the number and the brief. The call opens by saying it is automated and for this business."}
            </span>
          </label>

          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <SheetFooter className="border-border/60 border-t">
          <Button
            className="min-h-11 w-full"
            disabled={!(canSubmit && zoneSet)}
            onClick={submit}
            type="button"
          >
            {busy ? "Placing call…" : testMode ? "Call me now" : "Place call"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
