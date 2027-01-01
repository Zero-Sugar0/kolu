import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyStatedEmail,
  spokenEmail,
  writtenEmails,
} from "@/lib/meetings/stated-email";

const BOT = "Yed — Business Teammate";
const roster = [
  {
    id: 7,
    name: "Ama Mensah",
    present: true,
  },
];

describe("stated meeting emails", () => {
  it("reads a written address and a clear spoken address", () => {
    assert.deepEqual(writtenEmails("Send it to Ama@Example.com please"), [
      "ama@example.com",
    ]);
    assert.equal(
      spokenEmail("my email is ama dot mensah at example dot com"),
      "ama.mensah@example.com"
    );
    assert.equal(spokenEmail("ama at example"), null);
  });

  it("saves a chat address for the speaker", () => {
    const result = applyStatedEmail({
      botName: BOT,
      channel: "chat",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "Please send the recap to ama@example.com",
    });
    assert.equal(result.saved?.email, "ama@example.com");
    assert.equal(result.roster[0]?.preferredEmail, "ama@example.com");
  });

  it("does not save someone else's chat address as the speaker", () => {
    const result = applyStatedEmail({
      botName: BOT,
      channel: "chat",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "Please send it to kofi@example.com",
    });
    assert.equal(result.saved, null);
    assert.equal(result.roster[0]?.preferredEmail, undefined);
  });

  it("holds a spoken address until the participant confirms it", () => {
    const pending = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "ama at example dot com",
    });
    assert.equal(pending.saved, null);
    assert.equal(pending.roster[0]?.pendingSpokenEmail, "ama@example.com");
    const confirmed = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster: pending.roster,
      speaker: "Ama Mensah",
      text: "Yes, that's right.",
    });
    assert.equal(confirmed.saved?.email, "ama@example.com");
  });

  it("holds a spoken transcript address that already contains @", () => {
    const pending = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "my email is ama@example.com",
    });
    assert.equal(pending.saved, null);
    assert.equal(pending.roster[0]?.pendingSpokenEmail, "ama@example.com");
    const loose = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster: pending.roster,
      speaker: "Ama Mensah",
      text: "right",
    });
    assert.equal(loose.saved, null);
    assert.equal(loose.roster[0]?.preferredEmail, undefined);
  });

  it("does not save an ambiguous spoken address", () => {
    const result = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "ama at example",
    });
    assert.equal(result.saved, null);
    assert.equal(result.roster[0]?.pendingSpokenEmail, undefined);
  });

  it("records a decline and does not ask the contact resolver to invent an address", () => {
    const result = applyStatedEmail({
      botName: BOT,
      channel: "speech",
      participantId: 7,
      roster,
      speaker: "Ama Mensah",
      text: "No thanks, please don't send it.",
    });
    assert.equal(result.saved, null);
    assert.equal(result.roster[0]?.emailDeclined, true);
  });
});
