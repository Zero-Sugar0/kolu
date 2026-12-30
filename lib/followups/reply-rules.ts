// Mailbox reply matching. Pure, so tests can run without Composio.

export function gmailReplyQuery(email: string, since: Date): string {
  const epochSeconds = Math.floor(since.getTime() / 1000);
  return `from:${email} after:${epochSeconds}`;
}

export function providerMessageIdFromNote(
  note: string | null | undefined
): string | null {
  const match = note?.match(/Provider message id: ([^.]+)\./);
  const value = match?.[1]?.trim();
  return value || null;
}

export function threadIdFromResult(result: unknown): string | null {
  const row = asRecord(result);
  if (!row) {
    return null;
  }
  const data = asRecord(row.data) ?? row;
  for (const key of ["threadId", "thread_id", "conversationId"]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as Record<string, unknown>;
}

export function mailboxMessages(result: unknown): Record<string, unknown>[] {
  const row = asRecord(result);
  if (!row) {
    return [];
  }
  const data = asRecord(row.data) ?? row;
  const messages =
    data.messages ?? data.emails ?? data.items ?? data.value ?? row.value;
  if (!Array.isArray(messages)) {
    return [];
  }
  return messages.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object"
  );
}

function parseTimestamp(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const millis = value < 1_000_000_000_000 ? value * 1000 : value;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  if (/^\d+$/.test(value.trim())) {
    return parseTimestamp(Number(value.trim()));
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function messageTimestamp(
  message: Record<string, unknown>
): Date | null {
  return (
    parseTimestamp(message.time) ??
    parseTimestamp(message.date) ??
    parseTimestamp(message.internalDate) ??
    parseTimestamp(message.messageTimestamp) ??
    parseTimestamp(message.receivedDateTime) ??
    parseTimestamp(message.received_at) ??
    parseTimestamp(message.receivedAt)
  );
}

export function messagesHaveReplySince(result: unknown, since: Date): boolean {
  return mailboxMessages(result).some((message) => {
    const at = messageTimestamp(message);
    return Boolean(at && at.getTime() >= since.getTime());
  });
}
