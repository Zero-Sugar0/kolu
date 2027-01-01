import "server-only";

import { and, eq } from "drizzle-orm";
import { executeAppTool } from "@/lib/ai/tools/apps";
import {
  getConnectedAccountsByToolkit,
  getConnectedToolkitSlugs,
} from "@/lib/apps";
import { leadContactDecision } from "@/lib/autopilot/pre-send";
import { db } from "@/lib/db/queries";
import {
  contactIdentifier,
  contact as contactTable,
  missionApproval,
} from "@/lib/db/schema";
import {
  loadPreferredMailAccountId,
  loadPreferredMailApp,
} from "@/lib/followups/settings";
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
  accountId?: string | null;
  accountLabel?: string | null;
  input?: Record<string, unknown>;
  mailbox?: MailToolkit | null;
  recipients: { address: string; name: string | null }[];
  sourceKey: string;
  sourceKind?: "meeting" | "call";
  subject: string;
  toolName?: string | null;
};

export type SendOutcome = {
  accountId?: string | null;
  accountLabel?: string | null;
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
let mailAccountsForTests:
  | Partial<Record<MailToolkit, { id: string; label: string }[]>>
  | undefined;

export function setMailAccountsForTests(
  accounts:
    | Partial<Record<MailToolkit, { id: string; label: string }[]>>
    | undefined
) {
  mailAccountsForTests = accounts;
}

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

export async function resolveMailSendAccount(
  userId: string,
  toolkit: MailToolkit
): Promise<
  | { accountId: string; accountLabel: string; ok: true }
  | { error: string; ok: false }
> {
  const accounts: { id: string; label: string }[] = mailAccountsForTests
    ? (mailAccountsForTests[toolkit] ?? [])
    : ((await getConnectedAccountsByToolkit(userId).catch(() => new Map())).get(
        toolkit
      ) ?? []);
  if (accounts.length === 0) {
    if (
      mailToolkitForTests === toolkit ||
      connectedMailForTests?.has(toolkit)
    ) {
      return {
        accountId: "test-account",
        accountLabel: mailboxLabel(toolkit),
        ok: true,
      };
    }
    return {
      error: `Choose which ${mailboxLabel(toolkit)} account to send from`,
      ok: false,
    };
  }
  if (accounts.length === 1 && accounts[0]) {
    return {
      accountId: accounts[0].id,
      accountLabel: accounts[0].label,
      ok: true,
    };
  }
  const preferred = await loadPreferredMailAccountId(userId, toolkit);
  const chosen = accounts.find((account) => account.id === preferred);
  if (!chosen) {
    return {
      error: `Choose which ${mailboxLabel(toolkit)} account to send from`,
      ok: false,
    };
  }
  return {
    accountId: chosen.id,
    accountLabel: chosen.label,
    ok: true,
  };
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
  return value.flatMap((item) => {
    if (typeof item === "string") {
      return item.trim() ? [item.trim()] : [];
    }
    if (item && typeof item === "object" && "email" in item) {
      const email = String((item as { email: unknown }).email).trim();
      return email ? [email] : [];
    }
    if (item && typeof item === "object" && "address" in item) {
      const address = String((item as { address: unknown }).address).trim();
      return address ? [address] : [];
    }
    return [];
  });
}

const RECIPIENT_FIELDS = [
  "recipient_email",
  "extra_recipients",
  "to",
  "cc",
  "bcc",
  "cc_emails",
  "bcc_emails",
] as const;

function collectAddressesFromRecord(
  record: Record<string, unknown>,
  add: (address: string, name: string | null) => void
) {
  for (const field of RECIPIENT_FIELDS) {
    for (const address of addressesFromUnknown(record[field])) {
      add(address, null);
    }
  }
}

function wrapperTools(
  payload: Record<string, unknown>
): Record<string, unknown>[] {
  const input =
    payload.input && typeof payload.input === "object"
      ? (payload.input as Record<string, unknown>)
      : payload;
  const tools = input.tools ?? input.tool_calls ?? input.calls;
  if (!Array.isArray(tools)) {
    return [];
  }
  return tools.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object"
  );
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
      : (payload as Record<string, unknown>);
  collectAddressesFromRecord(input, add);
  for (const tool of wrapperTools(payload as Record<string, unknown>)) {
    const args =
      tool.arguments && typeof tool.arguments === "object"
        ? (tool.arguments as Record<string, unknown>)
        : tool;
    collectAddressesFromRecord(args, add);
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
  const recipients = recipientsFromMailPayload(payload);
  for (const recipient of recipients) {
    // biome-ignore lint/performance/noAwaitInLoops: each recipient is checked against do-not-contact
    if (await recipientAskedNotToBeContacted(userId, recipient.address)) {
      return {
        error: "The contact asked not to be contacted. Nothing was sent.",
        providerMessageId: null,
        status: "failed",
      };
    }
    if (recipient.address.includes("@")) {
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
  const account = await resolveAccountForApprovedSend(
    userId,
    toolkit,
    payload.accountId
  );
  if (!account.ok) {
    return {
      error: account.error,
      providerMessageId: null,
      status: "failed",
    };
  }
  let result: unknown;
  try {
    result = await executeAppTool(userId, payload.toolName, payload.input, {
      account: account.accountId,
    });
  } catch (caught) {
    return {
      error:
        caught instanceof Error
          ? caught.message
          : "The send result is unknown. It was not repeated.",
      providerMessageId: null,
      status: "unknown",
    };
  }
  const error = resultError(result);
  if (error) {
    return { error, providerMessageId: null, status: "failed" };
  }
  return {
    accountId: account.accountId,
    accountLabel: account.accountLabel,
    error: account.fellBack ? `Sent from ${account.accountLabel}.` : null,
    providerMessageId: providerMessageId(result),
    status: "sent",
  };
}

async function connectedMailAccounts(
  userId: string,
  toolkit: MailToolkit
): Promise<{ id: string; label: string }[]> {
  if (mailAccountsForTests) {
    return mailAccountsForTests[toolkit] ?? [];
  }
  return (
    (await getConnectedAccountsByToolkit(userId).catch(() => new Map())).get(
      toolkit
    ) ?? []
  );
}

async function resolveAccountForApprovedSend(
  userId: string,
  toolkit: MailToolkit,
  draftedAccountId: string | null | undefined
): Promise<
  | {
      accountId: string;
      accountLabel: string;
      fellBack: boolean;
      ok: true;
    }
  | { error: string; ok: false }
> {
  const accounts = await connectedMailAccounts(userId, toolkit);
  if (draftedAccountId) {
    const drafted = accounts.find((account) => account.id === draftedAccountId);
    if (drafted) {
      return {
        accountId: drafted.id,
        accountLabel: drafted.label,
        fellBack: false,
        ok: true,
      };
    }
  }
  const fallback = await resolveMailSendAccount(userId, toolkit);
  if (!fallback.ok) {
    return fallback;
  }
  return {
    ...fallback,
    fellBack: Boolean(
      draftedAccountId && draftedAccountId !== fallback.accountId
    ),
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

async function recipientAskedNotToBeContacted(
  userId: string,
  address: string
): Promise<boolean> {
  const value = address.trim().toLowerCase();
  if (!value) {
    return false;
  }
  const [row] = await db
    .select({ id: contactTable.id })
    .from(contactIdentifier)
    .innerJoin(contactTable, eq(contactTable.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, userId),
        eq(contactIdentifier.value, value),
        eq(contactTable.doNotContact, true)
      )
    )
    .limit(1);
  return Boolean(row);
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
    if (
      outcome.status === "sent" &&
      (outcome.accountId || outcome.accountLabel)
    ) {
      await db
        .update(missionApproval)
        .set({
          payload: {
            ...payload,
            accountId: outcome.accountId ?? payload.accountId ?? null,
            accountLabel: outcome.accountLabel ?? payload.accountLabel ?? null,
          },
        })
        .where(eq(missionApproval.id, approval.id));
    }
    const note = [
      outcome.status === "sent" ? "Sent." : null,
      outcome.accountLabel ? `Account: ${outcome.accountLabel}.` : null,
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
        : "The send could not start. Nothing was sent.";
    await finishApprovalSend(approval.id, "failed", note);
    return {
      error: note,
      providerMessageId: null,
      status: "failed",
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
          : "The send could not start. Nothing was sent.",
      providerMessageId: null,
      status: "failed",
    };
  }
}
