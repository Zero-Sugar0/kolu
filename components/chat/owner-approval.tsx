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
  decisionNote?: string | null;
  payload?: {
    accountLabel?: string | null;
    body?: string | null;
    channel?: string | null;
    contact?: string | null;
    draft?: string | null;
    mailbox?: string | null;
    recipients?: { address: string; name: string | null }[];
    subject?: string | null;
    toolName?: string | null;
  } | null;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  summary: string;
};

// The summary is "NAME: {json}" for tool actions. Split it so the name reads as a title and
// the JSON is shown formatted, instead of one long line that stretches the page.
function splitSummary(summary: string): {
  body: string | null;
  title: string | null;
  text: string;
} {
  const match = summary.match(/^([A-Za-z0-9_.-]+):\s*([[{][\s\S]*)$/);
  if (!match) {
    return { body: null, text: summary, title: null };
  }
  try {
    const parsed = JSON.parse(match[2]);
    return {
      body: JSON.stringify(parsed, null, 2),
      text: summary,
      title: match[1],
    };
  } catch {
    return { body: match[2], text: summary, title: match[1] };
  }
}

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
      // Some approvals (from event runs) are carried out by the server on approval.
      // Tell the agent so it reports the result instead of doing it again.
      const body = (await response.json().catch(() => null)) as {
        approval?: { carriedOut?: boolean; decisionNote?: string | null };
      } | null;
      const carriedOut = body?.approval?.carriedOut;
      const note = body?.approval?.decisionNote;
      sendMessage?.({
        text:
          decision === "rejected"
            ? `Rejected: ${summary} Do not send or do it.`
            : carriedOut === true
              ? `The owner approved this, and it was carried out: ${summary} Do not repeat it. Report the result in one line.`
              : note?.includes("added a task")
                ? `Approved, added a task for you to send it. ${note}`
                : carriedOut === false
                  ? `The owner approved this, but it could not be carried out: ${summary} Tell the owner what to do next.`
                  : `Approved: ${summary} Go ahead.`,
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

  const parts = splitSummary(summary);
  const heading =
    status === "pending"
      ? "Yed needs your approval for this"
      : status === "approved"
        ? "Approved"
        : "Rejected";

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 overflow-hidden rounded-xl border bg-card px-4 py-3">
      <p className="min-w-0 break-words font-medium text-sm">{heading}</p>
      {approval?.reason ? (
        <p className="min-w-0 whitespace-pre-wrap break-words text-muted-foreground text-sm">
          Why: {approval.reason}
        </p>
      ) : null}
      {parts.title ? (
        <p className="min-w-0 break-all font-mono text-muted-foreground text-xs">
          {parts.title}
        </p>
      ) : null}
      {parts.body ? (
        <pre className="max-h-72 min-w-0 max-w-full overflow-auto whitespace-pre rounded-lg bg-muted/50 p-3 font-mono text-xs leading-relaxed">
          <code>{parts.body}</code>
        </pre>
      ) : (
        <p className="min-w-0 whitespace-pre-wrap break-words text-sm">
          {parts.text}
        </p>
      )}
      {approval?.payload?.recipients &&
      approval.payload.recipients.length > 0 ? (
        <p className="text-sm">
          To:{" "}
          {approval.payload.recipients.map((item) => item.address).join(", ")}
        </p>
      ) : approval?.payload?.contact ? (
        <p className="text-sm">To: {approval.payload.contact}</p>
      ) : null}
      {approval?.payload?.channel ? (
        <p className="text-sm">Channel: {approval.payload.channel}</p>
      ) : null}
      {approval?.payload?.mailbox === "gmail" ||
      approval?.payload?.toolName === "GMAIL_SEND_EMAIL" ? (
        <p className="text-sm">Mailbox: Gmail</p>
      ) : approval?.payload?.mailbox === "outlook" ||
        approval?.payload?.toolName === "OUTLOOK_SEND_EMAIL" ? (
        <p className="text-sm">Mailbox: Outlook</p>
      ) : null}
      {approval?.payload?.accountLabel ? (
        <p className="text-sm">Account: {approval.payload.accountLabel}</p>
      ) : null}
      {approval?.payload?.subject ? (
        <p className="text-sm">Subject: {approval.payload.subject}</p>
      ) : null}
      {approval?.payload?.body || approval?.payload?.draft ? (
        <p className="whitespace-pre-wrap break-words text-sm">
          {approval.payload.body ?? approval.payload.draft}
        </p>
      ) : null}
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
