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

// Temporary. Shown only while VOICE_TEST_CALL_ENABLED is on. Calls the phone the
// owner types in, from a number on the main Twilio account.
export function TestCallButton() {
  const refresh = useVoiceRefresh();
  const { data } = useSWR<{ enabled: boolean }>(
    "/api/voice/test-call",
    fetcher
  );
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data?.enabled) {
    return null;
  }

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/voice/test-call", {
        body: JSON.stringify({ from, to }),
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
      toast.success("Calling now. Answer your phone.");
      setOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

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
              The agent calls the phone you enter, from the number you enter.
              When the call ends, the test is removed.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              className="min-h-11"
              inputMode="tel"
              onChange={(event) => setFrom(event.target.value)}
              placeholder="From: +15551234567"
              value={from}
            />
            <Input
              className="min-h-11"
              inputMode="tel"
              onChange={(event) => setTo(event.target.value)}
              placeholder="To: +233..."
              value={to}
            />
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
