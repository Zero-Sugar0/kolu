"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { useCallback } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/types";
import { fetcher } from "@/lib/utils";

type ApprovalStatus = {
  action: string;
  id: string;
  status: "pending" | "approved" | "rejected";
  summary: string;
};

// An approval the agent asked the owner for. It reads the same record as the
// Missions page, so a decision made in either place shows in both. After a
// decision, the chat gets a short message so the agent acts on it right away.
export function OwnerApprovalCard({
  approvalId,
  fallbackSummary,
  sendMessage,
}: {
  approvalId: string;
  fallbackSummary: string;
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
}) {
  const { mutate } = useSWRConfig();
  const key = `/api/missions/approvals/${approvalId}`;
  // Refreshes when the tab is shown again, like the Missions page does.
  const { data } = useSWR<{ approval: ApprovalStatus }>(key, fetcher);
  const approval = data?.approval;
  const summary = approval?.summary ?? fallbackSummary;
  const status = approval?.status ?? "pending";

  const decide = useCallback(
    async (decision: "approved" | "rejected") => {
      const response = await fetch(key, {
        body: JSON.stringify({ decision }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      // Refresh this card and the Missions views together.
      await mutate(key);
      mutate(
        (cacheKey) =>
          typeof cacheKey === "string" && cacheKey.startsWith("/api/missions")
      );
      if (!response.ok) {
        toast.error("That approval was already decided.");
        return;
      }
      toast.success(decision === "approved" ? "Approved." : "Rejected.");
      sendMessage?.({
        text:
          decision === "approved"
            ? `Approved: ${summary} Go ahead.`
            : `Rejected: ${summary} Do not send or do it.`,
      });
    },
    [key, mutate, sendMessage, summary]
  );

  const handleDecision = useCallback(
    (event: { currentTarget: HTMLButtonElement }) => {
      const { decision } = event.currentTarget.dataset;
      if (decision === "approved" || decision === "rejected") {
        decide(decision);
      }
    },
    [decide]
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card px-4 py-3">
      <p className="text-sm">
        {status === "pending"
          ? "Yed needs your approval for this:"
          : status === "approved"
            ? "Approved:"
            : "Rejected:"}{" "}
        <span className="whitespace-pre-wrap">{summary}</span>
      </p>
      {status === "pending" && (
        <div className="flex items-center gap-2">
          <Button
            data-decision="approved"
            disabled={!approval}
            onClick={handleDecision}
            size="sm"
            type="button"
          >
            Approve
          </Button>
          <Button
            data-decision="rejected"
            onClick={handleDecision}
            size="sm"
            type="button"
            variant="outline"
          >
            Reject
          </Button>
        </div>
      )}
    </div>
  );
}
