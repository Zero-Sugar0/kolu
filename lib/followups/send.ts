import "server-only";

import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { leadContactDecision } from "@/lib/autopilot/pre-send";
import {
  claimApprovalForSend,
  finishApprovalSend,
  getApproval,
} from "@/lib/missions/store";

export type MailToolkit = "gmail" | "outlook";

export type FollowupSendPayload = {
  body: string;
  channel: "email" | "whatsapp" | "owner_task";
  commitmentKey?: string | null;
  followupRecap?: boolean;
  input?: Record<string, unknown>;
  recipients: { address: string; name: string | null }[];
  sourceKey: string;
  sourceKind?: "meeting" | "call";
  subject: string;
  toolName?: string | null;
};

export type SendOutcome = {
  error: string | null;
  providerMessageId: string | null;
  status: "sent" | "failed" | "unknown" | "owner_task";
};

type SendExecutor = (input: {
  payload: FollowupSendPayload;
  userId: string;
}) => SendOutcome | Promise<SendOutcome>;

let sendForTests: SendExecutor | null = null;
let mailToolkitForTests: MailToolkit | null | undefined;

export function setFollowupSendForTests(executor: SendExecutor | null) {
  sendForTests = executor;
}

export function setMailToolkitForTests(
  toolkit: MailToolkit | null | undefined
) {
  mailToolkitForTests = toolkit;
}

export async function connectedMailToolkit(
  userId: string
): Promise<MailToolkit | null> {
  if (mailToolkitForTests !== undefined) {
    return mailToolkitForTests;
  }
  const connected = await getConnectedToolkitSlugs(userId).catch(
    () => new Set<string>()
  );
  if (connected.has("gmail")) {
    return "gmail";
  }
  if (connected.has("outlook")) {
    return "outlook";
  }
  return null;
}

// Official Composio slugs and parameters:
// GMAIL_SEND_EMAIL: recipient_email, subject, body, is_html
// OUTLOOK_SEND_EMAIL: to, subject, body, is_html
export function mailSendCall(
  toolkit: MailToolkit,
  payload: FollowupSendPayload
): { input: Record<string, unknown>; toolName: string } {
  const first = payload.recipients[0]?.address ?? "";
  const extra = payload.recipients.slice(1).map((item) => item.address);
  if (toolkit === "gmail") {
    return {
      input: {
        body: payload.body,
        extra_recipients: extra,
        is_html: false,
        recipient_email: first,
        subject: payload.subject,
      },
      toolName: "GMAIL_SEND_EMAIL",
    };
  }
  return {
    input: {
      body: payload.body,
      is_html: false,
      subject: payload.subject,
      to: payload.recipients.map((item) => item.address).join(", "),
    },
    toolName: "OUTLOOK_SEND_EMAIL",
  };
}

function providerMessageId(result: unknown): string | null {
  if (!result || typeof result !== "object") {
    return null;
  }
  const row = result as Record<string, unknown>;
  const data =
    row.data && typeof row.data === "object"
      ? (row.data as Record<string, unknown>)
      : row;
  for (const key of ["id", "message_id", "messageId"]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }
  return null;
}

function resultError(result: unknown): string | null {
  if (!result || typeof result !== "object") {
    return null;
  }
  const row = result as Record<string, unknown>;
  if (typeof row.error === "string" && row.error.trim()) {
    return row.error;
  }
  if (row.successful === false) {
    return "The mail app reported that the send failed.";
  }
  return null;
}

async function executeMailSend(
  userId: string,
  payload: FollowupSendPayload
): Promise<SendOutcome> {
  if (sendForTests) {
    return await sendForTests({ payload, userId });
  }
  if (payload.channel !== "email" || !payload.toolName || !payload.input) {
    return {
      error: "No mail connector is available for this message.",
      providerMessageId: null,
      status: "owner_task",
    };
  }
  for (const recipient of payload.recipients) {
    if (recipient.address.includes("@")) {
      // biome-ignore lint/performance/noAwaitInLoops: each recipient is checked against lead contact limits
      const decision = await leadContactDecision(userId, recipient.address);
      if (decision && !decision.allowed) {
        return {
          error: decision.reason,
          providerMessageId: null,
          status: "failed",
        };
      }
    }
  }
  const tools = await getAppsAgentTools(userId);
  const tool = tools[payload.toolName];
  if (!tool?.execute) {
    return {
      error: "The connected mail app is no longer available.",
      providerMessageId: null,
      status: "failed",
    };
  }
  try {
    const result = await tool.execute(
      payload.input as never,
      {
        messages: [],
        toolCallId: payload.sourceKey,
      } as never
    );
    const error = resultError(result);
    if (error) {
      return { error, providerMessageId: null, status: "failed" };
    }
    return {
      error: null,
      providerMessageId: providerMessageId(result),
      status: "sent",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "The send result is unknown. It was not repeated.",
      providerMessageId: null,
      status: "unknown",
    };
  }
}

export async function sendApprovedFollowup(input: {
  approvalId: string;
  userId: string;
}): Promise<SendOutcome> {
  const approval = await getApproval(input.approvalId);
  if (!approval || approval.userId !== input.userId) {
    return {
      error: "The approval could not be found.",
      providerMessageId: null,
      status: "failed",
    };
  }
  if (approval.status === "sent") {
    return { error: null, providerMessageId: null, status: "sent" };
  }
  if (approval.status === "unknown" || approval.status === "sending") {
    if (approval.status === "sending") {
      await finishApprovalSend(
        approval.id,
        "unknown",
        "The send was interrupted and may or may not have happened. It was not repeated."
      );
    }
    return {
      error:
        "The send result is unknown. Check the mail app before sending again.",
      providerMessageId: null,
      status: "unknown",
    };
  }
  const payload = approval.payload as FollowupSendPayload | null;
  if (!payload?.toolName || payload.channel !== "email") {
    return {
      error: "This approval has no mail send to carry out.",
      providerMessageId: null,
      status: "owner_task",
    };
  }
  const claimed = await claimApprovalForSend(approval.id);
  if (!claimed) {
    const current = await getApproval(approval.id);
    if (current?.status === "sent") {
      return { error: null, providerMessageId: null, status: "sent" };
    }
    return {
      error:
        "The send result is unknown. Check the mail app before sending again.",
      providerMessageId: null,
      status: "unknown",
    };
  }
  const outcome = await executeMailSend(input.userId, payload);
  const note = [
    outcome.status === "sent" ? "Sent." : null,
    outcome.providerMessageId
      ? `Provider message id: ${outcome.providerMessageId}.`
      : null,
    outcome.error,
  ]
    .filter(Boolean)
    .join(" ");
  if (outcome.status === "owner_task") {
    await finishApprovalSend(approval.id, "failed", note);
    return outcome;
  }
  await finishApprovalSend(
    approval.id,
    outcome.status === "sent"
      ? "sent"
      : outcome.status === "unknown"
        ? "unknown"
        : "failed",
    note
  );
  return outcome;
}

export async function executeMissionMailSend(input: {
  payload: FollowupSendPayload;
  userId: string;
}): Promise<SendOutcome> {
  return await executeMailSend(input.userId, input.payload);
}
