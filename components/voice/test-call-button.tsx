// biome-ignore-all lint/performance/noJsxPropsBind: handlers are inline in this small temporary control.
"use client";

import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { fetcher } from "@/lib/utils";

type Direction = "outbound" | "inbound";

const SELECT =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

// Temporary. Shown only while VOICE_TEST_CALL_ENABLED is on. Outbound calls the
// phone the owner types in. Inbound calls one of the owner's Yed numbers, so the
// agent on that number answers as it would for a customer.
export function TestCallButton() {
  const refresh = useVoiceRefresh();
  const { data } = useSWR<{
    apps?: { composioConfigured: boolean; connected: string[] };
    enabled: boolean;
  }>("/api/voice/test-call", fetcher);
  const { data: numbersData } = useSWR<{
    numbers: { agentId: string | null; e164: string; id: string }[];
  }>(data?.enabled ? "/api/voice/numbers" : null, fetcher);
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<Direction>("outbound");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data?.enabled) {
    return null;
  }
  const numbers = numbersData?.numbers ?? [];

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/voice/test-call", {
        body: JSON.stringify({ direction, from, to }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        toast.error(json.error ?? "The test call failed.");
        return;
      }
      toast.success(
        direction === "inbound"
          ? "Calling your Yed number now. The agent should answer."
          : "Calling now. Answer your phone."
      );
      setOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const toLabel =
    direction === "inbound"
      ? "Your Yed number"
      : "To (the phone that should ring)";

  return (
    <>
      <Button
        className="min-h-11"
        onClick={() => setOpen(true)}
        type="button"
        variant="outline"
      >
        Test call
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Test call</DialogTitle>
            <DialogDescription>
              {direction === "inbound"
                ? "Your test number calls one of your Yed numbers, and its agent answers. When the call ends, the test is removed."
                : "The agent calls the phone you enter, from the number you enter. When the call ends, the test is removed."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="min-h-11"
                onClick={() => setDirection("outbound")}
                type="button"
                variant={direction === "outbound" ? "default" : "outline"}
              >
                Outbound
              </Button>
              <Button
                className="min-h-11"
                onClick={() => setDirection("inbound")}
                type="button"
                variant={direction === "inbound" ? "default" : "outline"}
              >
                Inbound
              </Button>
            </div>
            <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs">
              {data?.apps?.composioConfigured
                ? data.apps.connected.length
                  ? `Connected apps the agent can use: ${data.apps.connected.join(", ")}`
                  : "No apps are connected yet. Connect them on the Apps page."
                : "Composio is not configured (COMPOSIO_API_KEY is missing), so the agent has only its business tools."}
            </p>
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">
                From (your number on the account)
              </span>
              <Input
                className="min-h-11"
                inputMode="tel"
                onChange={(event) => setFrom(event.target.value)}
                placeholder="+15551234567"
                value={from}
              />
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{toLabel}</span>
              {direction === "inbound" ? (
                <select
                  className={SELECT}
                  onChange={(event) => setTo(event.target.value)}
                  value={to}
                >
                  <option value="">
                    {numbers.length ? "Choose a number" : "No Yed numbers yet"}
                  </option>
                  {numbers.map((number) => (
                    <option key={number.id} value={number.e164}>
                      {number.e164}
                      {number.agentId ? "" : " (no agent yet)"}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  className="min-h-11"
                  inputMode="tel"
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="+233..."
                  value={to}
                />
              )}
            </div>
            <Button
              className="min-h-11"
              disabled={!(from && to) || busy}
              onClick={run}
              type="button"
            >
              {busy ? "Calling…" : "Call now"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
