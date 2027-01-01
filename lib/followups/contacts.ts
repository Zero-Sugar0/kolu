import "server-only";

import { and, eq, sql } from "drizzle-orm";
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
import { matchParticipantToAttendee } from "@/lib/decisions/contact-match";
import { loadMeetingCalendarAttendees } from "@/lib/followups/calendar-attendees";
import {
  callCounterpartyNumber,
  normalizeAddress,
  normalizeEmail,
  phonesFromLeadProfile,
} from "@/lib/followups/contact-rules";
import { isTrustedContactSource } from "@/lib/followups/contact-trust";
import { lookupNameRecord, saveNameEmail } from "@/lib/followups/name-map";
import type { FollowupSource } from "@/lib/followups/rules";
import { followupKey } from "@/lib/followups/rules";

export type ResolvedContact = Contact & {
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

async function leadForPhone(userId: string, phone: string) {
  const rows = await db
    .select({
      company: autopilotLead.company,
      email: autopilotLead.email,
      id: autopilotLead.id,
      name: autopilotLead.name,
      profile: autopilotLead.profile,
    })
    .from(autopilotLead)
    .where(
      and(
        eq(autopilotLead.userId, userId),
        sql`${autopilotLead.profile}::text LIKE ${`%${phone}%`}`
      )
    )
    .limit(20);
  const matches = rows.filter((row) => {
    const email = normalizeEmail(row.email);
    return Boolean(email) && phonesFromLeadProfile(row.profile).includes(phone);
  });
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

async function leadById(userId: string, leadId: string) {
  const [lead] = await db
    .select({
      company: autopilotLead.company,
      email: autopilotLead.email,
      id: autopilotLead.id,
      name: autopilotLead.name,
    })
    .from(autopilotLead)
    .where(and(eq(autopilotLead.userId, userId), eq(autopilotLead.id, leadId)))
    .limit(1);
  return lead ?? null;
}

async function identifierOwner(userId: string, value: string) {
  const [row] = await db
    .select({ contact })
    .from(contactIdentifier)
    .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, userId),
        eq(contactIdentifier.value, value)
      )
    )
    .limit(1);
  return row?.contact ?? null;
}

async function addIdentifier(input: {
  contactId: string;
  kind: "email" | "phone";
  userId: string;
  value: string;
}) {
  await db
    .insert(contactIdentifier)
    .values({
      contactId: input.contactId,
      kind: input.kind,
      userId: input.userId,
      value: input.value,
    })
    .onConflictDoNothing();
}

async function movePhoneToContact(input: {
  fromContactId: string;
  phone: string;
  toContactId: string;
  userId: string;
}) {
  if (input.fromContactId === input.toContactId) {
    return;
  }
  await db
    .update(contactIdentifier)
    .set({ contactId: input.toContactId })
    .where(
      and(
        eq(contactIdentifier.userId, input.userId),
        eq(contactIdentifier.contactId, input.fromContactId),
        eq(contactIdentifier.value, input.phone)
      )
    );
  const links = await db
    .select()
    .from(contactInteraction)
    .where(
      and(
        eq(contactInteraction.userId, input.userId),
        eq(contactInteraction.contactId, input.fromContactId)
      )
    );
  for (const link of links) {
    // biome-ignore lint/performance/noAwaitInLoops: each interaction link is moved onto the surviving contact
    await db
      .insert(contactInteraction)
      .values({
        contactId: input.toContactId,
        followupKey: link.followupKey,
        kind: link.kind,
        occurredAt: link.occurredAt,
        replyText: link.replyText,
        summary: link.summary,
        userId: input.userId,
      })
      .onConflictDoNothing();
  }
  await db
    .delete(contactInteraction)
    .where(
      and(
        eq(contactInteraction.userId, input.userId),
        eq(contactInteraction.contactId, input.fromContactId)
      )
    );
}

async function attachVerifiedEmail(input: {
  company?: string | null;
  contactId: string;
  email: string;
  followupKey: string;
  leadId?: string | null;
  name?: string | null;
  source: ContactSource;
  userId: string;
}): Promise<ResolvedContact> {
  const owner = await identifierOwner(input.userId, input.email);
  const targetId = owner?.id ?? input.contactId;
  if (owner && owner.id !== input.contactId) {
    const { phones } = await identifiersFor(input.contactId);
    for (const phone of phones) {
      // biome-ignore lint/performance/noAwaitInLoops: each phone moves onto the contact that already owns the email
      await movePhoneToContact({
        fromContactId: input.contactId,
        phone,
        toContactId: owner.id,
        userId: input.userId,
      });
    }
  } else {
    await addIdentifier({
      contactId: input.contactId,
      kind: "email",
      userId: input.userId,
      value: input.email,
    });
  }
  const [current] = await db
    .select()
    .from(contact)
    .where(eq(contact.id, targetId))
    .limit(1);
  if (!current) {
    throw new Error("Could not save the contact.");
  }
  const [updated] = await db
    .update(contact)
    .set({
      company: input.company ?? current.company,
      leadId: input.leadId ?? current.leadId,
      name: input.name ?? current.name,
      source: input.source,
      updatedAt: new Date(),
      verified: isTrustedContactSource(input.source) ? true : current.verified,
      verifiedAt: isTrustedContactSource(input.source)
        ? new Date()
        : current.verifiedAt,
    })
    .where(eq(contact.id, targetId))
    .returning();
  await linkInteraction({
    contactId: targetId,
    followupKey: input.followupKey,
    userId: input.userId,
  });
  return withAddresses(updated ?? current);
}

async function attachLeadEmailIfKnown(input: {
  contact: ResolvedContact;
  followupKey: string;
  phone: string;
  userId: string;
}): Promise<ResolvedContact> {
  if (input.contact.emails.length > 0) {
    return input.contact;
  }
  const linkedLead = input.contact.leadId
    ? await leadById(input.userId, input.contact.leadId)
    : null;
  const phoneLead = linkedLead
    ? null
    : await leadForPhone(input.userId, input.phone);
  const lead = linkedLead ?? phoneLead;
  const email = normalizeEmail(lead?.email);
  if (!(lead && email)) {
    return input.contact;
  }
  return attachVerifiedEmail({
    company: lead.company,
    contactId: input.contact.id,
    email,
    followupKey: input.followupKey,
    leadId: lead.id,
    name: input.contact.name ?? lead.name,
    source: "existing_lead",
    userId: input.userId,
  });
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

async function withAddresses(row: Contact): Promise<ResolvedContact> {
  const addresses = await identifiersFor(row.id);
  return { ...row, ...addresses };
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
          verified: isTrustedContactSource(input.source)
            ? true
            : existing.contact.verified,
          verifiedAt: isTrustedContactSource(input.source)
            ? new Date()
            : existing.contact.verifiedAt,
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
        verified: isTrustedContactSource(input.source),
        verifiedAt: isTrustedContactSource(input.source) ? new Date() : null,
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
  return withAddresses(row);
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
  const linked = await listInteractionContacts(input.userId, input.followupKey);
  const phoneOnly = linked.filter(
    (item) => item.phones.length > 0 && item.emails.length === 0
  );
  const saved =
    address.addressKind === "email" && phoneOnly.length === 1 && phoneOnly[0]
      ? await attachVerifiedEmail({
          company: lead?.company ?? phoneOnly[0].company,
          contactId: phoneOnly[0].id,
          email: address.addressKey,
          followupKey: input.followupKey,
          leadId: lead?.id ?? phoneOnly[0].leadId,
          name: input.name?.trim() || phoneOnly[0].name || lead?.name || null,
          source: lead ? "existing_lead" : "owner_confirmed",
          userId: input.userId,
        })
      : await upsertContact({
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
  const confirmedName = input.name?.trim().toLowerCase() ?? "";
  const unresolved = (followup?.unresolvedParticipants ?? []).filter((name) => {
    if (!confirmedName) {
      return true;
    }
    return name.trim().toLowerCase() !== confirmedName;
  });
  await db
    .update(interactionFollowup)
    .set({ unresolvedParticipants: unresolved, updatedAt: new Date() })
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId)
      )
    );
  const { resumeFollowupAfterContact } = await import("@/lib/followups/resume");
  await resumeFollowupAfterContact({
    followupKey: input.followupKey,
    userId: input.userId,
  });
  if (address.addressKind === "email" && input.name?.trim()) {
    await saveNameEmail({
      email: address.addressKey,
      name: input.name,
      userId: input.userId,
    });
  }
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
        transcript: voiceCall.transcript,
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
      const saved = await upsertContact({
        addressKind: "phone",
        addressValue: phone,
        followupKey: key,
        name: null,
        source: "call_number",
        userId,
      });
      const person = await attachLeadEmailIfKnown({
        contact: saved,
        followupKey: key,
        phone,
        userId,
      });
      contacts.push(person);
    }
    return { contacts, unresolved };
  }

  const [row] = await db
    .select({
      participants: meeting.participants,
      transcript: meeting.transcript,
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
  const attended = (row?.participants ?? []).filter(
    (person) => person.name.trim() && person.name.trim() !== "Participant"
  );

  const remember = async (
    email: string,
    name: string | null,
    contactSource: ContactSource
  ) => {
    if (ownerEmail && email === ownerEmail) {
      return;
    }
    const lead = await leadForEmail(userId, email);
    contacts.push(
      await upsertContact({
        addressKind: "email",
        addressValue: email,
        company: lead?.company ?? null,
        followupKey: key,
        leadId: lead?.id ?? null,
        name: name ?? lead?.name ?? null,
        source: lead ? "existing_lead" : contactSource,
        userId,
      })
    );
  };

  if (attended.length === 0) {
    for (const attendee of attendees) {
      const label = attendee.name?.trim() || attendee.email;
      if (ownerEmail && attendee.email === ownerEmail) {
        continue;
      }
      unresolved.push(label);
    }
    return { contacts, unresolved };
  }

  const usedEmails = new Set<string>();
  for (const person of attended) {
    const name = person.name.trim();
    if (person.emailDeclined) {
      unresolved.push(name);
      continue;
    }
    const stated = normalizeEmail(person.preferredEmail);
    if (stated) {
      // biome-ignore lint/performance/noAwaitInLoops: each participant is resolved in turn
      await remember(stated, name, "participant_stated");
      usedEmails.add(stated);
      continue;
    }
    const mapped = await lookupNameRecord(userId, name);
    if (mapped?.email && mapped.source === "participant_stated") {
      await remember(mapped.email, name, "participant_stated");
      usedEmails.add(mapped.email);
      continue;
    }
    if (mapped?.email && mapped.source === "owner_confirmed") {
      await remember(mapped.email, name, "name_mapping");
      usedEmails.add(mapped.email);
      continue;
    }
    const exact = attendees.find(
      (attendee) =>
        attendee.name &&
        attendee.name.trim().toLowerCase() === name.toLowerCase() &&
        !usedEmails.has(attendee.email)
    );
    if (exact) {
      await remember(exact.email, name, "calendar_attendee");
      usedEmails.add(exact.email);
      continue;
    }
    const available = attendees.filter(
      (attendee) => !usedEmails.has(attendee.email)
    );
    const guessed = await matchParticipantToAttendee({
      attendees: available,
      participantName: name,
      userId,
    });
    if (guessed) {
      usedEmails.add(guessed);
    }
    unresolved.push(name);
  }

  return { contacts, unresolved };
}

export async function contactsForFollowup(
  userId: string,
  source: FollowupSource
): Promise<ResolvedContacts> {
  const resolved = await resolveInteractionContacts(userId, source);
  const linked = await listInteractionContacts(userId, followupKey(source));
  const byId = new Map<string, ResolvedContact>();
  for (const person of [...resolved.contacts, ...linked]) {
    byId.set(person.id, person);
  }
  const contacts: ResolvedContact[] = [];
  for (const person of byId.values()) {
    // biome-ignore lint/performance/noAwaitInLoops: each merged contact reloads its identifiers
    contacts.push(await withAddresses(person));
  }
  const unresolved = resolved.unresolved.filter((name) => {
    const needle = name.trim().toLowerCase();
    return !contacts.some(
      (item) =>
        item.name &&
        item.name.trim().toLowerCase() === needle &&
        item.emails.length > 0
    );
  });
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
    resolved.push(await withAddresses(row.contact));
  }
  return resolved;
}

export function resolveVerifiedRecipient(
  contacts: ResolvedContact[],
  contactValue: string | null
): ResolvedContact | null {
  const verified = contacts.filter(
    (item) =>
      item.verified &&
      !item.doNotContact &&
      (item.emails.length > 0 || item.phones.length > 0)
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
