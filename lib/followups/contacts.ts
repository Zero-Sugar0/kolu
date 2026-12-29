import "server-only";

import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  autopilotLead,
  type Contact,
  type ContactSource,
  contact,
  contactIdentifier,
  contactInteraction,
  interactionFollowup,
  meeting,
  user,
  voiceCall,
} from "@/lib/db/schema";
import { loadMeetingCalendarAttendees } from "@/lib/followups/calendar-attendees";
import {
  callCounterpartyNumber,
  normalizeAddress,
  normalizeEmail,
} from "@/lib/followups/contact-rules";
import type { FollowupSource } from "@/lib/followups/rules";
import { followupKey } from "@/lib/followups/rules";

export type ResolvedContact = Contact & {
  alreadyKnown: boolean;
  emails: string[];
  phones: string[];
};

export type ResolvedContacts = {
  contacts: ResolvedContact[];
  unresolved: string[];
};

async function leadForEmail(userId: string, email: string) {
  const [lead] = await db
    .select({
      company: autopilotLead.company,
      email: autopilotLead.email,
      id: autopilotLead.id,
      name: autopilotLead.name,
    })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        sql`lower(${autopilotLead.email}) = ${email.trim().toLowerCase()}`
      )
    )
    .limit(1);
  return lead ?? null;
}

async function identifiersFor(contactId: string) {
  const rows = await db
    .select()
    .from(contactIdentifier)
    .where(eq(contactIdentifier.contactId, contactId));
  return {
    emails: rows.filter((row) => row.kind === "email").map((row) => row.value),
    phones: rows.filter((row) => row.kind === "phone").map((row) => row.value),
  };
}

async function withAddresses(
  row: Contact,
  alreadyKnown: boolean
): Promise<ResolvedContact> {
  const addresses = await identifiersFor(row.id);
  return { ...row, alreadyKnown, ...addresses };
}

async function linkInteraction(input: {
  contactId: string;
  followupKey: string;
  userId: string;
}) {
  await db
    .insert(contactInteraction)
    .values({
      contactId: input.contactId,
      followupKey: input.followupKey,
      userId: input.userId,
    })
    .onConflictDoNothing();
}

async function identifierRow(userId: string, value: string) {
  const [existing] = await db
    .select({ contact, identifier: contactIdentifier })
    .from(contactIdentifier)
    .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, userId),
        eq(contactIdentifier.value, value)
      )
    )
    .limit(1);
  return existing ?? null;
}

async function alreadyKnownBeforeInteraction(input: {
  addressValue: string;
  followupKey: string;
  leadId?: string | null;
  userId: string;
}): Promise<boolean> {
  if (input.leadId) {
    return true;
  }
  const existing = await identifierRow(input.userId, input.addressValue);
  if (!existing) {
    return false;
  }
  const [followup] = await db
    .select({ createdAt: interactionFollowup.createdAt })
    .from(interactionFollowup)
    .where(eq(interactionFollowup.key, input.followupKey))
    .limit(1);
  if (followup && existing.contact.createdAt < followup.createdAt) {
    return true;
  }
  const [other] = await db
    .select({ followupKey: contactInteraction.followupKey })
    .from(contactInteraction)
    .where(
      and(
        eq(contactInteraction.contactId, existing.contact.id),
        ne(contactInteraction.followupKey, input.followupKey)
      )
    )
    .limit(1);
  return Boolean(other);
}

// Finds the person by a verified email or phone, or creates one. A matching
// autopilot lead is linked, never copied into a second lead row.
async function upsertContact(input: {
  addressKind: "email" | "phone";
  addressValue: string;
  company?: string | null;
  followupKey: string;
  leadId?: string | null;
  name: string | null;
  source: ContactSource;
  userId: string;
}): Promise<ResolvedContact> {
  const alreadyKnown = await alreadyKnownBeforeInteraction({
    addressValue: input.addressValue,
    followupKey: input.followupKey,
    leadId: input.leadId,
    userId: input.userId,
  });

  const row = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ contact })
      .from(contactIdentifier)
      .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
      .where(
        and(
          eq(contactIdentifier.userId, input.userId),
          eq(contactIdentifier.value, input.addressValue)
        )
      )
      .limit(1);

    if (existing?.contact) {
      const [updated] = await tx
        .update(contact)
        .set({
          company: input.company ?? existing.contact.company,
          leadId: input.leadId ?? existing.contact.leadId,
          name: input.name ?? existing.contact.name,
          source: input.source,
          updatedAt: new Date(),
          verified: true,
          verifiedAt: new Date(),
        })
        .where(eq(contact.id, existing.contact.id))
        .returning();
      return updated ?? existing.contact;
    }

    const [created] = await tx
      .insert(contact)
      .values({
        company: input.company ?? null,
        leadId: input.leadId ?? null,
        name: input.name,
        source: input.source,
        userId: input.userId,
        verified: true,
        verifiedAt: new Date(),
      })
      .returning();
    if (!created) {
      throw new Error("Could not save the contact.");
    }
    const inserted = await tx
      .insert(contactIdentifier)
      .values({
        contactId: created.id,
        kind: input.addressKind,
        userId: input.userId,
        value: input.addressValue,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted[0]) {
      return created;
    }
    await tx.delete(contact).where(eq(contact.id, created.id));
    const [winner] = await tx
      .select({ contact })
      .from(contactIdentifier)
      .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
      .where(
        and(
          eq(contactIdentifier.userId, input.userId),
          eq(contactIdentifier.value, input.addressValue)
        )
      )
      .limit(1);
    if (!winner?.contact) {
      throw new Error("Could not save the contact.");
    }
    return winner.contact;
  });

  await linkInteraction({
    contactId: row.id,
    followupKey: input.followupKey,
    userId: input.userId,
  });
  return withAddresses(row, alreadyKnown);
}

export async function followupBelongsToUser(
  followupKeyValue: string,
  userId: string
): Promise<boolean> {
  const [row] = await db
    .select({ key: interactionFollowup.key })
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, followupKeyValue),
        eq(interactionFollowup.userId, userId)
      )
    )
    .limit(1);
  return Boolean(row);
}

export async function confirmOwnerContact(input: {
  address: string;
  followupKey: string;
  name?: string | null;
  userId: string;
}): Promise<ResolvedContact | null> {
  if (!(await followupBelongsToUser(input.followupKey, input.userId))) {
    return null;
  }
  const address = normalizeAddress(input.address);
  if (!address) {
    return null;
  }
  const lead =
    address.addressKind === "email"
      ? await leadForEmail(input.userId, address.addressKey)
      : null;
  const saved = await upsertContact({
    addressKind: address.addressKind,
    addressValue: address.addressKey,
    company: lead?.company ?? null,
    followupKey: input.followupKey,
    leadId: lead?.id ?? null,
    name: input.name?.trim() || lead?.name || null,
    source: lead ? "existing_lead" : "owner_confirmed",
    userId: input.userId,
  });
  const [followup] = await db
    .select({
      unresolvedParticipants: interactionFollowup.unresolvedParticipants,
    })
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId)
      )
    )
    .limit(1);
  const confirmedName = (input.name?.trim() || saved.name || "").toLowerCase();
  const remaining = (followup?.unresolvedParticipants ?? []).filter((name) => {
    const current = name.trim().toLowerCase();
    if (confirmedName && current === confirmedName) {
      return false;
    }
    return true;
  });
  const unresolved =
    remaining.length === (followup?.unresolvedParticipants ?? []).length &&
    (followup?.unresolvedParticipants ?? []).length === 1
      ? []
      : remaining;
  await db
    .update(interactionFollowup)
    .set({ unresolvedParticipants: unresolved, updatedAt: new Date() })
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId)
      )
    );
  return saved;
}

export async function resolveInteractionContacts(
  userId: string,
  source: FollowupSource
): Promise<ResolvedContacts> {
  const key = followupKey(source);
  const contacts: ResolvedContact[] = [];
  const unresolved: string[] = [];

  if (source.kind === "call") {
    const [row] = await db
      .select({
        direction: voiceCall.direction,
        fromNumber: voiceCall.fromNumber,
        toNumber: voiceCall.toNumber,
      })
      .from(voiceCall)
      .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
      .limit(1);
    const phone = row
      ? callCounterpartyNumber({
          direction: row.direction,
          fromNumber: row.fromNumber,
          toNumber: row.toNumber,
        })
      : null;
    if (phone) {
      contacts.push(
        await upsertContact({
          addressKind: "phone",
          addressValue: phone,
          followupKey: key,
          name: null,
          source: "call_number",
          userId,
        })
      );
    }
    return { contacts, unresolved };
  }

  const [row] = await db
    .select({
      participants: meeting.participants,
    })
    .from(meeting)
    .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
    .limit(1);
  const [owner] = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const ownerEmail = normalizeEmail(owner?.email);
  const attendees = await loadMeetingCalendarAttendees({
    meetingId: source.id,
    userId,
  });
  for (const attendee of attendees) {
    if (ownerEmail && attendee.email === ownerEmail) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each attendee is resolved and saved in turn
    const lead = await leadForEmail(userId, attendee.email);
    contacts.push(
      await upsertContact({
        addressKind: "email",
        addressValue: attendee.email,
        company: lead?.company ?? null,
        followupKey: key,
        leadId: lead?.id ?? null,
        name: attendee.name ?? lead?.name ?? null,
        source: lead ? "existing_lead" : "calendar_attendee",
        userId,
      })
    );
  }

  for (const person of row?.participants ?? []) {
    const name = person.name.trim();
    if (!name) {
      continue;
    }
    const matched = contacts.some(
      (item) =>
        item.name &&
        item.name.trim().toLowerCase() === name.toLowerCase() &&
        item.emails.length > 0
    );
    if (!matched) {
      unresolved.push(name);
    }
  }

  return { contacts, unresolved };
}

export async function listInteractionContacts(
  userId: string,
  followupKeyValue: string
): Promise<ResolvedContact[]> {
  const rows = await db
    .select({ contact })
    .from(contactInteraction)
    .innerJoin(contact, eq(contact.id, contactInteraction.contactId))
    .where(
      and(
        eq(contactInteraction.userId, userId),
        eq(contactInteraction.followupKey, followupKeyValue)
      )
    );
  const resolved: ResolvedContact[] = [];
  for (const row of rows) {
    // biome-ignore lint/performance/noAwaitInLoops: each contact's identifiers are loaded in turn
    const alreadyKnown = await alreadyKnownBeforeInteraction({
      addressValue:
        (await identifiersFor(row.contact.id)).emails[0] ??
        (await identifiersFor(row.contact.id)).phones[0] ??
        "",
      followupKey: followupKeyValue,
      leadId: row.contact.leadId,
      userId,
    });
    resolved.push(await withAddresses(row.contact, alreadyKnown));
  }
  return resolved;
}

export function resolveVerifiedRecipient(
  contacts: ResolvedContact[],
  contactValue: string | null
): ResolvedContact | null {
  const verified = contacts.filter(
    (item) =>
      item.verified && (item.emails.length > 0 || item.phones.length > 0)
  );
  if (!contactValue?.trim()) {
    return verified.length === 1 ? (verified[0] ?? null) : null;
  }
  const named = normalizeAddress(contactValue);
  if (named) {
    return (
      verified.find((item) =>
        named.addressKind === "email"
          ? item.emails.includes(named.addressKey)
          : item.phones.includes(named.addressKey)
      ) ?? null
    );
  }
  const needle = contactValue.trim().toLowerCase();
  const matches = verified.filter(
    (item) => item.name && item.name.trim().toLowerCase() === needle
  );
  return matches.length === 1 ? (matches[0] ?? null) : null;
}
