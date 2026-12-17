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
// Opened from an agent's editor, the test starts with that agent, so its own apps
// and tools are used. Opened from the calls page, it starts with the temporary test
// agent, which has no apps.
export function TestCallButton({
  defaultAgentId,
}: {
  defaultAgentId?: string;
}) {
  const refresh = useVoiceRefresh();
  const { data } = useSWR<{
    apps?: { composioConfigured: boolean; connected: string[] };
    enabled: boolean;
  }>("/api/voice/test-call", fetcher);
  const { data: numbersData } = useSWR<{
    numbers: { agentId: string | null; e164: string; id: string }[];
  }>(data?.enabled ? "/api/voice/numbers" : null, fetcher);
  const { data: agentsData } = useSWR<{
    agents: {
      apps: { name: string; slug: string }[];
      id: string;
      name: string;
    }[];
  }>(data?.enabled ? "/api/voice/agents" : null, fetcher);
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<Direction>("outbound");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // The agent that makes an outbound call. Empty means the temporary test agent.
  const [agentId, setAgentId] = useState(defaultAgentId ?? "");
  // Apps the owner has unticked. Every app of the chosen agent is used unless it is here,
  // so the choice is right even when the agent list loads after the card opens.
  const [unticked, setUnticked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (!data?.enabled) {
    return null;
  }
  const numbers = numbersData?.numbers ?? [];
  const agents = agentsData?.agents ?? [];
  const chosenAgent = agents.find((agent) => agent.id === agentId);

  const appSlugs = (chosenAgent?.apps ?? [])
    .map((app) => app.slug)
    .filter((slug) => !unticked.includes(slug));

  function pickAgent(id: string) {
    setAgentId(id);
    setUnticked([]);
  }

  function toggleApp(slug: string) {
    setUnticked((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug]
    );
  }

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/voice/test-call", {
        body: JSON.stringify(
          direction === "outbound" && chosenAgent
            ? { agentId: chosenAgent.id, appSlugs, direction, from, to }
            : { direction, from, to }
        ),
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
            {direction === "outbound" ? (
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Agent that makes the call</span>
                <select
                  className={SELECT}
                  onChange={(event) => pickAgent(event.target.value)}
                  value={agentId}
                >
                  <option value="">Temporary test agent</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name}
                    </option>
                  ))}
                </select>
                {agentId === "" ? (
                  <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-800 text-xs dark:text-amber-300">
                    The temporary test agent has no apps, so this call cannot
                    use your calendar or other apps. Pick your agent to test its
                    tools.
                  </p>
                ) : null}
                {chosenAgent ? (
                  <fieldset className="flex flex-col gap-2 rounded-lg border border-border/70 p-3">
                    <legend className="px-1 text-xs text-muted-foreground">
                      Apps this call may use
                    </legend>
                    {chosenAgent.apps.length ? (
                      chosenAgent.apps.map((app) => (
                        <label
                          className="flex min-h-11 cursor-pointer items-center gap-2"
                          key={app.slug}
                        >
                          <input
                            checked={!unticked.includes(app.slug)}
                            onChange={() => toggleApp(app.slug)}
                            type="checkbox"
                          />
                          <span>{app.name}</span>
                        </label>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        This agent has no apps. The call uses its business tools
                        only.
                      </p>
                    )}
                  </fieldset>
                ) : null}
              </div>
            ) : null}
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
