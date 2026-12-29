"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { fetcher } from "@/lib/utils";

type FollowupSettingsData = {
  autoSendRecap: boolean;
  preferredMailApp: "gmail" | "outlook";
};

export function FollowupSettings() {
  const { data, mutate } = useSWR<FollowupSettingsData>(
    "/api/user/auto-send-recap",
    fetcher
  );
  const [pending, setPending] = useState(false);
  const enabled = data?.autoSendRecap === true;
  const preferredMailApp = data?.preferredMailApp ?? "gmail";
  const toggle = useCallback(async () => {
    setPending(true);
    try {
      const response = await fetch("/api/user/auto-send-recap", {
        body: JSON.stringify({ autoSendRecap: !enabled }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        toast.error("Could not update the recap setting.");
        return;
      }
      await mutate();
    } finally {
      setPending(false);
    }
  }, [enabled, mutate]);
  const saveMailbox = useCallback(
    async (event: { currentTarget: HTMLSelectElement }) => {
      const next = event.currentTarget.value;
      if (next !== "gmail" && next !== "outlook") {
        return;
      }
      setPending(true);
      try {
        const response = await fetch("/api/user/auto-send-recap", {
          body: JSON.stringify({ preferredMailApp: next }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        if (!response.ok) {
          toast.error("Could not update the mailbox setting.");
          return;
        }
        await mutate();
      } finally {
        setPending(false);
      }
    },
    [mutate]
  );

  return (
    <div className="mt-6 flex flex-col gap-2 border-t border-border/70 pt-5">
      <p className="text-sm font-medium">Meeting recaps</p>
      <p className="text-sm text-muted-foreground">
        Off by default. When on, a plain recap may be sent to known verified
        contacts who were in a meeting. Calls, new recipients, and other
        follow-up messages still wait for your approval.
      </p>
      <Button
        disabled={pending || data === undefined}
        onClick={toggle}
        size="sm"
        type="button"
        variant={enabled ? "outline" : "default"}
      >
        {enabled ? "Turn auto-send off" : "Allow recap auto-send"}
      </Button>
      <label
        className="mt-3 flex flex-col gap-1 text-sm"
        htmlFor="preferred-mail-app"
      >
        Mailbox when Gmail and Outlook are both connected
        <select
          className="min-h-11 rounded-lg border border-border bg-background px-3"
          disabled={pending || data === undefined}
          id="preferred-mail-app"
          onChange={saveMailbox}
          value={preferredMailApp}
        >
          <option value="gmail">Gmail</option>
          <option value="outlook">Outlook</option>
        </select>
      </label>
    </div>
  );
}
