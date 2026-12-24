import { Actions, Button, Card, CardText } from "chat";
import { approvalActionId } from "@/lib/channels/approval-message";

// The card shown in the owner's channel: the summary, with Approve and Decline.
export function buildApprovalCard(
  approvalId: string,
  summary: string,
  reason: string | null
) {
  const body =
    summary.trim().slice(0, 500) || "An action is waiting for your decision.";
  const why = reason?.trim().slice(0, 500);
  return Card({
    children: [
      ...(why ? [CardText({ children: `Why: ${why}` })] : []),
      CardText({ children: body }),
      Actions({
        children: [
          Button({
            id: approvalActionId("approved", approvalId),
            label: "Approve",
            style: "primary",
          }),
          Button({
            id: approvalActionId("rejected", approvalId),
            label: "Decline",
          }),
        ],
      }),
    ],
    title: "Approval needed",
  });
}
