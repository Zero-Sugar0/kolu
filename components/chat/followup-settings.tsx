"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { fetcher } from "@/lib/utils";

export function FollowupSettings() {
  const { data, mutate } = useSWR<{ autoSendRecap: boolean }>(
    "/api/user/auto-send-recap",
    fetcher
  );
  const [pending, setPending] = useState(false);
  const enabled = data?.autoSendRecap === true;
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
    </div>
  );
}
