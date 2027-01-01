import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  contact,
  contactIdentifier,
  contactInteraction,
  interactionFollowup,
  meeting,
  participantNameMap,
  user,
} from "@/lib/db/schema";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { setCalendarAttendeesForTests } from "@/lib/followups/calendar-attendees";
import { resolveInteractionContacts } from "@/lib/followups/contacts";
import { followupKey } from "@/lib/followups/rules";

const hasDatabase = Boolean(process.env.POSTGRES_URL);
const savedEnv = snapshotEnv();

describe("meeting contact resolution", { skip: !hasDatabase }, () => {
  let userId = "";

  before(async () => {
    enableDecisions();
    const [created] = await db
      .insert(user)
      .values({
        email: `meeting-contacts-${Date.now()}@example.test`,
        name: "Owner",
      })
      .returning({ id: user.id });
    userId = created.id;
  });

  after(async () => {
    resetDecisionTransport();
    restoreEnv(savedEnv);
    setCalendarAttendeesForTests(null);
    if (!userId) {
      return;
    }
    await db
      .delete(contactInteraction)
      .where(eq(contactInteraction.userId, userId));
    await db
      .delete(contactIdentifier)
      .where(eq(contactIdentifier.userId, userId));
    await db.delete(contact).where(eq(contact.userId, userId));
    await db
      .delete(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    await db
      .delete(participantNameMap)
      .where(eq(participantNameMap.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  async function insertMeeting(participants: { id: number; name: string }[]) {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-contacts-${Date.now()}-${participants.length}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/contacts",
        participants: participants.map((person) => ({
          ...person,
          present: true,
        })),
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "queued",
      userId,
    });
    return row.id;
  }

  it("does not treat calendar invitees as attendees when the roster is empty", async () => {
    setCalendarAttendeesForTests(async () => [
      { email: "ama@example.test", name: "Ama Mensah" },
      { email: "kofi@example.test", name: "Kofi Boateng" },
    ]);
    const meetingId = await insertMeeting([]);
    const resolved = await resolveInteractionContacts(userId, {
      id: meetingId,
      kind: "meeting",
    });
    assert.equal(resolved.contacts.length, 0);
    assert.deepEqual(resolved.unresolved, ["Ama Mensah", "Kofi Boateng"]);
  });

  it("keeps a Jev name match unverified and does not reuse one attendee", async () => {
    mockDecisionTransport(() => ({
      answers: [
        {
          choice: "attendee-0",
          confidence: 0.95,
          name: "attendee",
          probabilities: [{ probability: 0.95, value: "attendee-0" }],
          type: "choice",
        },
      ],
    }));
    setCalendarAttendeesForTests(async () => [
      { email: "ama@example.test", name: "Ama M." },
    ]);
    const meetingId = await insertMeeting([
      { id: 1, name: "Ama Mensah" },
      { id: 2, name: "Ama Mensah Junior" },
    ]);
    const resolved = await resolveInteractionContacts(userId, {
      id: meetingId,
      kind: "meeting",
    });
    assert.equal(resolved.contacts.length, 0);
    assert.deepEqual(resolved.unresolved, ["Ama Mensah", "Ama Mensah Junior"]);
  });

  it("does not let a previous decline block a later Recall email suggestion path", async () => {
    await db.insert(participantNameMap).values({
      declined: true,
      email: null,
      nameKey: "ama mensah",
      source: "participant_stated",
      userId,
    });
    setCalendarAttendeesForTests(async () => []);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-decline-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/decline",
        participants: [
          {
            email: "ama@example.test",
            id: 1,
            name: "Ama Mensah",
            present: true,
          },
        ],
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const resolved = await resolveInteractionContacts(userId, {
      id: row.id,
      kind: "meeting",
    });
    assert.equal(resolved.contacts.length, 0);
    assert.deepEqual(resolved.unresolved, ["Ama Mensah"]);
  });
});
