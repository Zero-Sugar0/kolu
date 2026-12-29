import "server-only";

import { executeAppTool } from "@/lib/ai/tools/apps";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { leadContactDecision } from "@/lib/autopilot/pre-send";
import { loadPreferredMailApp } from "@/lib/followups/settings";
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
  mailbox?: MailToolkit | null;
  recipients: { address: string; name: string | null }[];
  sourceKey: string;
  sourceKind?: "meeting" | "call";
  subject: string;
  toolName?: string | null;
};

export type SendOutcome = {
  error: string | null;
  providerMessageId: string | null;
  status: "sent" | "failed" | "unknown" | "owner_task" | "sending";
};

type SendExecutor = (input: {
  payload: FollowupSendPayload;
  userId: string;
}) => SendOutcome | Promise<SendOutcome>;

let sendForTests: SendExecutor | null = null;
let mailToolkitForTests: MailToolkit | null | undefined;
let connectedMailForTests: Set<MailToolkit> | undefined;

export function setFollowupSendForTests(executor: SendExecutor | null) {
  sendForTests = executor;
}

export function setMailToolkitForTests(
  toolkit: MailToolkit | null | undefined
) {
  mailToolkitForTests = toolkit;
}

export function setConnectedMailAppsForTests(
  toolkits: MailToolkit[] | undefined
) {
  connectedMailForTests = toolkits ? new Set(toolkits) : undefined;
}

export function mailboxLabel(toolkit: MailToolkit): string {
  return toolkit === "gmail" ? "Gmail" : "Outlook";
}

export function toolkitFromToolName(
  toolName: string | null | undefined
): MailToolkit | null {
  if (toolName === "GMAIL_SEND_EMAIL") {
    return "gmail";
  }
  if (toolName === "OUTLOOK_SEND_EMAIL") {
    return "outlook";
  }
  return null;
}

async function connectedMailApps(userId: string): Promise<Set<MailToolkit>> {
  if (connectedMailForTests) {
    return connectedMailForTests;
  }
  if (mailToolkitForTests !== undefined) {
    return mailToolkitForTests
      ? new Set<MailToolkit>([mailToolkitForTests])
      : new Set();
  }
  const connected = await getConnectedToolkitSlugs(userId).catch(
    () => new Set<string>()
  );
  const apps = new Set<MailToolkit>();
  if (connected.has("gmail")) {
    apps.add("gmail");
  }
  if (connected.has("outlook")) {
    apps.add("outlook");
  }
  return apps;
}

export async function connectedMailToolkit(
  userId: string
): Promise<MailToolkit | null> {
  const connected = await connectedMailApps(userId);
  if (connected.has("gmail") && connected.has("outlook")) {
    return await loadPreferredMailApp(userId);
  }
  if (connected.has("gmail")) {
    return "gmail";
  }
  if (connected.has("outlook")) {
    return "outlook";
  }
  return null;
}

export async function mailToolkitIsConnected(
  userId: string,
  toolkit: MailToolkit
): Promise<boolean> {
  const connected = await connectedMailApps(userId);
  return connected.has(toolkit);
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

function addressesFromUnknown(value: unknown): string[] {
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

export function recipientsFromMailPayload(
  payload:
    | (Record<string, unknown> & {
        contact?: unknown;
        input?: unknown;
        recipients?: unknown;
      })
    | FollowupSendPayload
    | null
    | undefined
): { address: string; name: string | null }[] {
  if (!payload) {
    return [];
  }
  const contact =
    "contact" in payload && typeof payload.contact === "string"
      ? payload.contact
      : null;
  const seen = new Set<string>();
  const recipients: { address: string; name: string | null }[] = [];
  const add = (address: string, name: string | null) => {
    const key = address.trim().toLowerCase();
    if (!key || seen.has(key)) {
      return;
    }
    seen.add(key);
    recipients.push({ address: address.trim(), name });
  };
  if (Array.isArray(payload.recipients)) {
    for (const item of payload.recipients) {
      if (item && typeof item === "object" && "address" in item) {
        const address = String((item as { address: unknown }).address);
        const name =
          "name" in item && typeof (item as { name: unknown }).name === "string"
            ? (item as { name: string }).name
            : null;
        add(address, name);
      }
    }
  }
  const input =
    payload.input && typeof payload.input === "object"
      ? (payload.input as Record<string, unknown>)
      : {};
  for (const address of addressesFromUnknown(input.recipient_email)) {
    add(address, null);
  }
  for (const address of addressesFromUnknown(input.extra_recipients)) {
    add(address, null);
  }
  for (const address of addressesFromUnknown(input.to)) {
    add(address, null);
  }
  if (contact) {
    add(contact, null);
  }
  return recipients;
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
  if (row.resultType === "failed" || row.successful === false) {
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
  const toolkit = toolkitFromToolName(payload.toolName);
  if (!toolkit) {
    return {
      error: "This approval has no mail send to carry out.",
      providerMessageId: null,
      status: "owner_task",
    };
  }
  if (!(await mailToolkitIsConnected(userId, toolkit))) {
    return {
      error: `The chosen ${mailboxLabel(toolkit)} mailbox is no longer connected. Nothing was sent, and the other mail app was not used.`,
      providerMessageId: null,
      status: "failed",
    };
  }
  const recipients =
    payload.recipients.length > 0
      ? payload.recipients
      : recipientsFromMailPayload(payload);
  for (const recipient of recipients) {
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
  const result = await executeAppTool(userId, payload.toolName, payload.input);
  const error = resultError(result);
  if (error) {
    return { error, providerMessageId: null, status: "failed" };
  }
  return {
    error: null,
    providerMessageId: providerMessageId(result),
    status: "sent",
  };
}

function outcomeFromStatus(status: string | undefined): SendOutcome | null {
  if (status === "sent") {
    return { error: null, providerMessageId: null, status: "sent" };
  }
  if (status === "sending") {
    return {
      error: "This send is already in progress.",
      providerMessageId: null,
      status: "sending",
    };
  }
  if (status === "unknown") {
    return {
      error:
        "The send result is unknown. Check the mail app before sending again.",
      providerMessageId: null,
      status: "unknown",
    };
  }
  return null;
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
  const existing = outcomeFromStatus(approval.status);
  if (existing) {
    return existing;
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
    return (
      outcomeFromStatus(current?.status) ?? {
        error: "The send could not be claimed.",
        providerMessageId: null,
        status: "failed",
      }
    );
  }
  try {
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
    if (outcome.status === "sending") {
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
  } catch (error) {
    const note =
      error instanceof Error
        ? error.message
        : "The send result is unknown. It was not repeated.";
    await finishApprovalSend(approval.id, "unknown", note);
    return {
      error: note,
      providerMessageId: null,
      status: "unknown",
    };
  }
}

export async function executeMissionMailSend(input: {
  payload: FollowupSendPayload;
  userId: string;
}): Promise<SendOutcome> {
  try {
    return await executeMailSend(input.userId, input.payload);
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
