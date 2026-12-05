// biome-ignore-all lint/performance/noJsxPropsBind: handler is inline in this small temporary control.
"use client";

import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { useVoiceRefresh } from "@/components/voice/use-voice-refresh";
import { fetcher } from "@/lib/utils";

// Temporary. Shown only while the test-call switch is on. Calls the owner's own
// phone from the test number on the main Twilio account.
export function TestCallButton() {
  const refresh = useVoiceRefresh();
  const { data } = useSWR<{ enabled: boolean }>(
    "/api/voice/test-call",
    fetcher
  );
  if (!data?.enabled) {
    return null;
  }
  async function run() {
    const response = await fetch("/api/voice/test-call", { method: "POST" });
    const json = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      toast.error(json.error ?? "The test call failed.");
      return;
    }
    toast.success("Test call placed. Answer your phone.");
    await refresh();
  }
  return (
    <Button className="min-h-11" onClick={run} type="button" variant="outline">
      Run test call
    </Button>
  );
}
