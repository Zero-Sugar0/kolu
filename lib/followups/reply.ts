import "server-only";

import { and, desc, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import { executeAppTool } from "@/lib/ai/tools/apps";
import { getUserEvents } from "@/lib/app-events";
import { getConnectedToolkitSlugs } from "@/lib/apps";
import { db } from "@/lib/db/queries";
import {
  autopilotLead,
  autopilotTouch,
  contact,
  contactIdentifier,
  contactInteraction,
  interactionCommitment,
  interactionFollowup,
  missionApproval,
} from "@/lib/db/schema";
import { normalizeEmail, normalizePhone } from "@/lib/followups/contact-rules";
import { refreshFollowupLoop } from "@/lib/followups/loop";
import {
  gmailReplyQuery,
  messagesHaveReplySince,
  providerMessageIdFromNote,
  threadIdFromResult,
} from "@/lib/followups/reply-rules";
import {
  connectedMailToolkit,
  resolveMailSendAccount,
} from "@/lib/followups/send";
import { followupReplyNoticeKey } from "@/lib/owner/notice-rules";
import { notifyOwnerNow } from "@/lib/owner/notify";

export const MAIL_REPLY_TRIGGERS = [
  "GMAIL_NEW_GMAIL_MESSAGE",
  "OUTLOOK_MESSAGE_TRIGGER",
] as const;

type MailSearch = (input: {
  email: string;
  since: Date;
  userId: string;
}) => Promise<boolean>;

let mailSearchForTests: MailSearch | null = null;
let triggersConnectedForTests: boolean | null = null;

export function setMailSearchForTests(search: MailSearch | null) {
  mailSearchForTests = search;
}

export function setMailTriggersConnectedForTests(value: boolean | null) {
  triggersConnectedForTests = value;
}

function senderFromTrigger(data: Record<string, unknown>): string | null {
  const candidates = [
    data.sender,
    data.from,
    data.from_email,
    typeof data.outlook_message === "object" && data.outlook_message
      ? (data.outlook_message as { from?: unknown }).from
      : null,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string") {
      const email = normalizeEmail(candidate.replace(/.*<([^>]+)>/, "$1"));
      if (email) {
        return email;
      }
    }
    if (
      candidate &&
      typeof candidate === "object" &&
      "emailAddress" in candidate
    ) {
      const address = (candidate as { emailAddress?: { address?: string } })
        .emailAddress?.address;
      const email = normalizeEmail(address);
      if (email) {
        return email;
      }
    }
  }
  return null;
}

async function mailTriggersConnected(userId: string): Promise<boolean> {
  if (triggersConnectedForTests !== null) {
    return triggersConnectedForTests;
  }
  try {
    const slugs = [...(await getConnectedToolkitSlugs(userId))];
    const events = await getUserEvents(userId, slugs);
    return events.triggers.some(
      (trigger) =>
        !trigger.disabledAt &&
        (MAIL_REPLY_TRIGGERS as readonly string[]).includes(trigger.triggerName)
    );
  } catch {
    return false;
  }
}

async function lastSentProviderMessageId(
  userId: string,
  email: string
): Promise<string | null> {
  const rows = await db
    .select({
      decisionNote: missionApproval.decisionNote,
      payload: missionApproval.payload,
    })
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, userId),
        eq(missionApproval.status, "sent")
      )
    )
    .orderBy(desc(missionApproval.decidedAt))
    .limit(20);
  for (const row of rows) {
    const recipients = Array.isArray(row.payload?.recipients)
      ? row.payload.recipients
      : [];
    const matches = recipients.some((item) => {
      if (!item || typeof item !== "object" || !("address" in item)) {
        return false;
      }
      return (
        typeof item.address === "string" &&
        item.address.toLowerCase() === email.toLowerCase()
      );
    });
    if (!matches) {
      continue;
    }
    const messageId = providerMessageIdFromNote(row.decisionNote);
    if (messageId) {
      return messageId;
    }
  }
  return null;
}

async function threadHasReply(input: {
  accountId: string;
  email: string;
  since: Date;
  toolkit: "gmail" | "outlook";
  userId: string;
}): Promise<boolean> {
  const messageId = await lastSentProviderMessageId(input.userId, input.email);
  if (!messageId) {
    return false;
  }
  if (input.toolkit === "gmail") {
    // Official slugs: GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID then
    // GMAIL_FETCH_MESSAGE_BY_THREAD_ID.
    const message = await executeAppTool(
      input.userId,
      "GMAIL_FETCH_MESSAGE_BY_MESSAGE_ID",
      { format: "metadata", message_id: messageId },
      { account: input.accountId }
    );
    const threadId = threadIdFromResult(message);
    if (!threadId) {
      return false;
    }
    const thread = await executeAppTool(
      input.userId,
      "GMAIL_FETCH_MESSAGE_BY_THREAD_ID",
      { thread_id: threadId },
      { account: input.accountId }
    );
    return messagesHaveReplySince(thread, input.since);
  }
  // Official slug: OUTLOOK_GET_MESSAGE. conversationId groups the thread.
  const message = await executeAppTool(
    input.userId,
    "OUTLOOK_GET_MESSAGE",
    { message_id: messageId },
    { account: input.accountId }
  );
  const conversationId = threadIdFromResult(message);
  if (!conversationId) {
    return false;
  }
  const thread = await executeAppTool(
    input.userId,
    "OUTLOOK_QUERY_EMAILS",
    {
      filter: `conversationId eq '${conversationId.replaceAll("'", "''")}'`,
      top: 10,
    },
    { account: input.accountId }
  );
  return messagesHaveReplySince(thread, input.since);
}

async function mailboxHasReply(input: {
  email: string;
  since: Date;
  userId: string;
}): Promise<boolean> {
  if (mailSearchForTests) {
    return mailSearchForTests(input);
  }
  const toolkit = await connectedMailToolkit(input.userId);
  if (!toolkit) {
    return false;
  }
  const account = await resolveMailSendAccount(input.userId, toolkit);
  if (!account.ok) {
    return false;
  }
  try {
    if (
      await threadHasReply({
        accountId: account.accountId,
        email: input.email,
        since: input.since,
        toolkit,
        userId: input.userId,
      })
    ) {
      return true;
    }
    if (toolkit === "gmail") {
      // Official slug: GMAIL_FETCH_EMAILS. Gmail after: accepts epoch seconds.
      const result = await executeAppTool(
        input.userId,
        "GMAIL_FETCH_EMAILS",
        {
          max_results: 5,
          query: gmailReplyQuery(input.email, input.since),
          verbose: false,
        },
        { account: account.accountId }
      );
      return messagesHaveReplySince(result, input.since);
    }
    // Official slug: OUTLOOK_QUERY_EMAILS. Graph lists messages on data.value.
    const result = await executeAppTool(
      input.userId,
      "OUTLOOK_QUERY_EMAILS",
      {
        filter: `from/emailAddress/address eq '${input.email.replaceAll("'", "''")}' and receivedDateTime ge ${input.since.toISOString()}`,
        top: 5,
      },
      { account: account.accountId }
    );
    return messagesHaveReplySince(result, input.since);
  } catch {
    return false;
  }
}

export async function recordContactReply(input: {
  address?: string | null;
  contactId?: string | null;
  summary: string;
  userId: string;
}): Promise<number> {
  let contactId = input.contactId ?? null;
  if (!contactId && input.address) {
    const email = normalizeEmail(input.address);
    const phone = normalizePhone(input.address);
    const value = email ?? phone;
    if (value) {
      const [found] = await db
        .select({ contactId: contactIdentifier.contactId })
        .from(contactIdentifier)
        .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
        .where(
          and(
            eq(contactIdentifier.userId, input.userId),
            eq(contactIdentifier.value, value),
            eq(contact.verified, true)
          )
        )
        .limit(1);
      contactId = found?.contactId ?? null;
    }
  }
  if (!contactId) {
    return 0;
  }
  const now = new Date();
  const changed = await db
    .update(interactionCommitment)
    .set({ repliedAt: now, updatedAt: now })
    .where(
      and(
        eq(interactionCommitment.userId, input.userId),
        eq(interactionCommitment.contactId, contactId),
        eq(interactionCommitment.assigneeType, "external"),
        eq(interactionCommitment.status, "open"),
        isNull(interactionCommitment.repliedAt)
      )
    )
    .returning({ followupKey: interactionCommitment.followupKey });
  if (changed.length === 0) {
    return 0;
  }
  const keys = [...new Set(changed.map((row) => row.followupKey))];
  await db
    .update(interactionFollowup)
    .set({
      lastReplyAt: now,
      lastReplySummary: input.summary.slice(0, 400),
      loopStage: "replied",
      updatedAt: now,
    })
    .where(
      and(
        eq(interactionFollowup.userId, input.userId),
        inArray(interactionFollowup.key, keys)
      )
    );
  await db
    .update(contactInteraction)
    .set({
      replyText: input.summary.slice(0, 800),
    })
    .where(
      and(
        eq(contactInteraction.userId, input.userId),
        eq(contactInteraction.contactId, contactId),
        inArray(contactInteraction.followupKey, keys)
      )
    );
  for (const key of keys) {
    // biome-ignore lint/performance/noAwaitInLoops: each follow-up loop stage is refreshed
    await refreshFollowupLoop(input.userId, key);
  }
  await notifyOwnerNow({
    dedupeKey: followupReplyNoticeKey({ contactId, followupKeys: keys }),
    text: `A contact replied, so chasing stopped. ${input.summary.slice(0, 240)} Open Follow-ups for the thread.`,
    userId: input.userId,
  }).catch(() => undefined);
  return changed.length;
}

export async function handleMailTriggerReply(input: {
  data: Record<string, unknown>;
  triggerSlug: string;
  userId: string;
}): Promise<void> {
  if (!(MAIL_REPLY_TRIGGERS as readonly string[]).includes(input.triggerSlug)) {
    return;
  }
  let sender = senderFromTrigger(input.data);
  if (
    !sender &&
    input.triggerSlug === "OUTLOOK_MESSAGE_TRIGGER" &&
    typeof input.data.id === "string"
  ) {
    // Outlook trigger payload may omit the body; OUTLOOK_GET_MESSAGE loads it.
    const result = await executeAppTool(input.userId, "OUTLOOK_GET_MESSAGE", {
      message_id: input.data.id,
      select: ["from", "subject", "bodyPreview"],
    }).catch(() => null);
    sender = senderFromTrigger(
      result && typeof result === "object"
        ? ((result as { data?: Record<string, unknown> }).data ??
            (result as Record<string, unknown>))
        : {}
    );
  }
  if (!sender) {
    return;
  }
  const subject =
    typeof input.data.subject === "string" ? input.data.subject : "a reply";
  await recordContactReply({
    address: sender,
    summary: `${sender} replied: ${subject}`,
    userId: input.userId,
  });
}

export async function contactHasRepliedSince(input: {
  contactId: string | null;
  since: Date;
  userId: string;
}): Promise<boolean> {
  if (!input.contactId) {
    return false;
  }
  const [open] = await db
    .select({ repliedAt: interactionCommitment.repliedAt })
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, input.userId),
        eq(interactionCommitment.contactId, input.contactId),
        isNotNull(interactionCommitment.repliedAt),
        gte(interactionCommitment.repliedAt, input.since)
      )
    )
    .orderBy(desc(interactionCommitment.repliedAt))
    .limit(1);
  if (open?.repliedAt) {
    return true;
  }
  const [lead] = await db
    .select({ leadId: contact.leadId })
    .from(contact)
    .where(
      and(eq(contact.id, input.contactId), eq(contact.userId, input.userId))
    )
    .limit(1);
  if (lead?.leadId) {
    const [touch] = await db
      .select({ replyAt: autopilotTouch.replyAt })
      .from(autopilotTouch)
      .where(
        and(
          eq(autopilotTouch.userId, input.userId),
          eq(autopilotTouch.leadId, lead.leadId),
          isNotNull(autopilotTouch.replyAt),
          gte(autopilotTouch.replyAt, input.since)
        )
      )
      .orderBy(desc(autopilotTouch.replyAt))
      .limit(1);
    if (touch?.replyAt) {
      return true;
    }
  }
  if (await mailTriggersConnected(input.userId)) {
    return false;
  }
  const emails = await db
    .select({ value: contactIdentifier.value })
    .from(contactIdentifier)
    .where(
      and(
        eq(contactIdentifier.userId, input.userId),
        eq(contactIdentifier.contactId, input.contactId),
        eq(contactIdentifier.kind, "email")
      )
    );
  const replies = await Promise.all(
    emails.map((row) =>
      mailboxHasReply({
        email: row.value,
        since: input.since,
        userId: input.userId,
      })
    )
  );
  return replies.some(Boolean);
}

export async function matchAutopilotReply(input: {
  leadId: string;
  text: string;
  userId: string;
}): Promise<void> {
  const [lead] = await db
    .select({ email: autopilotLead.email })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.id, input.leadId),
        eq(autopilotLead.userId, input.userId)
      )
    )
    .limit(1);
  if (!lead?.email) {
    return;
  }
  await recordContactReply({
    address: lead.email,
    summary: input.text.slice(0, 240),
    userId: input.userId,
  });
}
