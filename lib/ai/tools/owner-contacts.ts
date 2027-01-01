import { randomUUID } from "node:crypto";
import { tool } from "ai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { resolveOwnerTime } from "@/lib/business/owner-time";
import { db } from "@/lib/db/queries";
import { contact, interactionCommitment } from "@/lib/db/schema";
import { followupBelongsToUser } from "@/lib/followups/contacts";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

const followupKeyText = z
  .string()
  .regex(/^(meeting|call):[A-Za-z0-9_-]{1,80}$/);

export function createContactTools(userId: string, userTimeZone?: string) {
  return {
    contactSet: tool({
      description:
        "Change a follow-up contact's name, company, verified status or do-not-contact flag. Marking a contact do-not-contact stops outreach to them. Marking one verified needs the owner's approval first. Use the contact id from the follow-up.",
      execute: async ({ contactId, company, doNotContact, name, verified }) => {
        const changes: Partial<typeof contact.$inferInsert> = {};
        if (name !== undefined) {
          changes.name = name;
        }
        if (company !== undefined) {
          changes.company = company;
        }
        if (doNotContact !== undefined) {
          changes.doNotContact = doNotContact;
        }
        if (verified !== undefined) {
          changes.verified = verified;
          changes.verifiedAt = verified ? new Date() : null;
        }
        if (Object.keys(changes).length === 0) {
          return { error: "Give at least one field to change." };
        }
        try {
          const [row] = await db
            .update(contact)
            .set({ ...changes, updatedAt: new Date() })
            .where(and(eq(contact.id, contactId), eq(contact.userId, userId)))
            .returning({
              company: contact.company,
              doNotContact: contact.doNotContact,
              id: contact.id,
              name: contact.name,
              verified: contact.verified,
            });
          return row ? { contact: row } : { error: "Contact not found." };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        company: z.string().max(200).optional(),
        contactId: z.uuid(),
        doNotContact: z.boolean().optional(),
        name: z.string().min(1).max(200).optional(),
        verified: z.boolean().optional(),
      }),
    }),

    followupAdd: tool({
      description:
        "Add an action for the owner to a follow-up that already exists, such as a check they need to make themselves. It is assigned to the owner, so yed does not chase it. Pass the follow-up's key from followupList. This does not start a new follow-up or send anything.",
      execute: async ({ description, dueAt, followupKey, priority }) => {
        const [kind, id] = followupKey.split(":");
        try {
          if (!(await followupBelongsToUser(followupKey, userId))) {
            return { error: "Follow-up not found." };
          }
          let due: Date | null = null;
          if (dueAt) {
            const resolved = resolveOwnerTime(dueAt, userTimeZone);
            if (!resolved.date) {
              return { error: resolved.error };
            }
            due = resolved.date;
          }
          const [row] = await db
            .insert(interactionCommitment)
            .values({
              assignee: null,
              assigneeType: "owner",
              description,
              dueAt: due,
              followupKey,
              key: `manual:${randomUUID()}`,
              priority,
              sourceId: id,
              sourceKind: kind as "meeting" | "call",
              userId,
            })
            .returning({
              description: interactionCommitment.description,
              dueAt: interactionCommitment.dueAt,
              id: interactionCommitment.id,
              status: interactionCommitment.status,
            });
          return {
            action: {
              description: row.description,
              dueAt: row.dueAt?.toISOString() ?? null,
              id: row.id,
              status: row.status,
            },
          };
        } catch (error) {
          return { error: errorMessage(error) };
        }
      },
      inputSchema: z.object({
        description: z.string().min(3).max(500),
        dueAt: z.string().min(1).max(60).optional(),
        followupKey: followupKeyText,
        priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
      }),
    }),
  };
}
