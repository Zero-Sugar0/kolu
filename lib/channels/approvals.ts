import "server-only";

import type { ActionEvent } from "chat";
import { buildApprovalCard } from "@/lib/channels/approval-card";
import {
  canDecideFromChannel,
  decisionReply,
  parseApprovalAction,
} from "@/lib/channels/approval-message";
import { findChannelConnection } from "@/lib/channels/connections";
import { providerForThreadId } from "@/lib/channels/providers";
import type { MissionApproval } from "@/lib/db/schema";
import { decideMissionApproval } from "@/lib/missions/service";
import { getApproval } from "@/lib/missions/store";

// An approval shows in the owner's preferred channel as a card with Approve and Decline. A press is
// decided by the same function as the chat and the Missions page, so every surface agrees.

// Posts the card for a newly created approval. A failed post never fails the run that asked for it;
// the approval is still on the chat and Missions pages.
export async function postApprovalCard(
  approval: MissionApproval
): Promise<boolean> {
  try {
    const { getPreferredChannelForUser, channelBot } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(approval.userId);
    if (!preferred?.threadId) {
      return false;
    }
    await channelBot
      .thread(preferred.threadId)
      .post(
        buildApprovalCard(
          approval.id,
          approval.summary,
          approval.reason,
          approval.payload
        )
      );
    return true;
  } catch (error) {
    console.error("[approvals] Unable to post the approval to the channel", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}

// A button press from a channel. Only the linked owner can decide; the answer is posted in the thread.
export async function handleApprovalAction(event: ActionEvent): Promise<void> {
  const parsed = parseApprovalAction(event.actionId);
  if (!parsed) {
    return;
  }
  const reply = async (text: string) => {
    await event.thread?.post(text).catch(() => undefined);
  };
  try {
    const approval = await getApproval(parsed.approvalId);
    if (!approval) {
      await reply(decisionReply({ kind: "not-found" }));
      return;
    }
    const provider = providerForThreadId(event.threadId);
    const externalTenantId = event.thread?.channel?.id;
    const externalUserId = event.user?.userId;
    const connection =
      provider && externalTenantId && externalUserId
        ? await findChannelConnection({
            externalTenantId,
            externalUserId,
            provider,
          })
        : null;
    if (!canDecideFromChannel(connection?.userId ?? null, approval.userId)) {
      await reply(decisionReply({ kind: "not-owner" }));
      return;
    }
    const decided = await decideMissionApproval({
      approvalId: approval.id,
      decision: parsed.decision,
    });
    if (!decided) {
      const current = await getApproval(approval.id);
      await reply(
        decisionReply({
          kind: "already-decided",
          status: current?.status ?? "decided",
        })
      );
      return;
    }
    await reply(
      decisionReply({
        carriedOut:
          "carriedOut" in decided
            ? (decided as { carriedOut?: boolean }).carriedOut
            : undefined,
        decision: parsed.decision,
        kind: "decided",
        note: decided.decisionNote ?? undefined,
      })
    );
  } catch (error) {
    console.error(
      "[approvals] Unable to decide the approval from the channel",
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      }
    );
    await reply(
      "Something went wrong deciding this approval. Try again from the Missions page."
    );
  }
}
