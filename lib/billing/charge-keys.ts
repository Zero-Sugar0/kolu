// Stable Polar external_id values and billing-period keys. Polar skips a second
// event with the same external_id, so a retry must reuse the key from the first
// attempt.

export function utcBillingPeriod(now: Date): string {
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${now.getUTCFullYear()}-${month}`;
}

export function extraNumberIdempotencyKey(
  userId: string,
  billingPeriod: string
): string {
  return `yed.extra_number_cents:${userId}:${billingPeriod}`;
}

export function callMinutesIdempotencyKey(callId: string): string {
  return `yed.call_minutes:${callId}`;
}

export function meetingMinutesIdempotencyKey(meetingId: string): string {
  return `yed.meeting_minutes:${meetingId}`;
}
