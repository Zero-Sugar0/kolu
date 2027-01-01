import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyParticipantEmail,
  applyParticipantEvent,
  rosterSummary,
} from "@/lib/meetings/roster";

const BOT = "Yed — Business Teammate";

describe("applyParticipantEvent", () => {
  it("adds a person on join and marks them gone on leave", () => {
    let roster = applyParticipantEvent(
      [],
      { id: 7, name: "Seyyid Annan", type: "participant_events.join" },
      BOT
    );
    assert.deepEqual(roster, [
      {
        id: 7,
        name: "Seyyid Annan",
        present: true,
        screenshareOn: false,
        speaking: false,
        webcamOn: false,
      },
    ]);
    roster = applyParticipantEvent(
      roster,
      { id: 7, name: "Seyyid Annan", type: "participant_events.leave" },
      BOT
    );
    assert.deepEqual(roster, [
      {
        id: 7,
        name: "Seyyid Annan",
        present: false,
        screenshareOn: false,
        speaking: false,
        webcamOn: false,
      },
    ]);
  });

  it("does not bring someone back on an update", () => {
    const roster = [
      {
        id: 7,
        name: "Ama",
        present: false,
        screenshareOn: false,
        speaking: false,
        webcamOn: false,
      },
    ];
    assert.equal(
      applyParticipantEvent(
        roster,
        { id: 7, name: "Ama", type: "participant_events.update" },
        BOT
      ),
      roster
    );
  });

  it("stores an email from participant_events.update", () => {
    const roster = applyParticipantEvent(
      [{ id: 7, name: "Ama", present: true }],
      {
        email: "Ama@Example.com",
        id: 7,
        name: "Ama",
        type: "participant_events.update",
      },
      BOT
    );
    assert.equal(roster[0]?.email, "ama@example.com");
  });

  it("leaves the bot out", () => {
    assert.deepEqual(
      applyParticipantEvent(
        [],
        { id: 1, name: BOT, type: "participant_events.join" },
        BOT
      ),
      []
    );
  });

  it("keeps a known name when a later event has none", () => {
    const roster = applyParticipantEvent(
      [],
      { id: 3, name: "Kofi", type: "participant_events.join" },
      BOT
    );
    assert.deepEqual(
      applyParticipantEvent(
        roster,
        { id: 3, name: null, type: "participant_events.update" },
        BOT
      ),
      roster
    );
  });

  it("tracks speaking, camera, and screenshare", () => {
    let roster = applyParticipantEvent(
      [],
      { id: 4, name: "Ama", type: "participant_events.join" },
      BOT
    );
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.speech_on" },
      BOT
    );
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.webcam_on" },
      BOT
    );
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.screenshare_on" },
      BOT
    );
    assert.deepEqual(roster, [
      {
        id: 4,
        name: "Ama",
        present: true,
        screenshareOn: true,
        speaking: true,
        webcamOn: true,
      },
    ]);
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.speech_off" },
      BOT
    );
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.webcam_off" },
      BOT
    );
    roster = applyParticipantEvent(
      roster,
      { id: 4, name: "Ama", type: "participant_events.screenshare_off" },
      BOT
    );
    assert.deepEqual(roster, [
      {
        id: 4,
        name: "Ama",
        present: true,
        screenshareOn: false,
        speaking: false,
        webcamOn: false,
      },
    ]);
  });
});

describe("applyParticipantEmail", () => {
  it("assigns an email by participant id", () => {
    const roster = applyParticipantEmail(
      [
        { id: 1, name: "Ama", present: true },
        { id: 2, name: "Ama", present: true },
      ],
      { email: "ama.one@example.com", id: 1, name: "Ama" }
    );
    assert.equal(roster[0]?.email, "ama.one@example.com");
    assert.equal(roster[1]?.email, undefined);
  });

  it("does not assign by a duplicate display name", () => {
    const roster = applyParticipantEmail(
      [
        { id: 1, name: "Ama", present: true },
        { id: 2, name: "Ama", present: true },
      ],
      { email: "ama@example.com", name: "Ama" }
    );
    assert.equal(roster[0]?.email, undefined);
    assert.equal(roster[1]?.email, undefined);
  });
});

describe("rosterSummary", () => {
  it("lists people present and the most recent speaker", () => {
    const text = rosterSummary(
      [
        { id: 1, name: "Seyyid Annan", present: true },
        { id: 2, name: "Ama", present: true },
        { id: 3, name: "Kofi", present: false },
      ],
      "Seyyid Annan"
    );
    assert.match(text, /People in the meeting now: Seyyid Annan, Ama\./);
    assert.doesNotMatch(text, /Kofi/);
    assert.match(text, /most recent speaker is Seyyid Annan/);
  });

  it("reports who is speaking, on camera, or sharing a screen", () => {
    const text = rosterSummary(
      [
        {
          id: 1,
          name: "Ama",
          present: true,
          speaking: true,
          webcamOn: true,
        },
        {
          id: 2,
          name: "Kofi",
          present: true,
          screenshareOn: true,
        },
      ],
      "Ama"
    );
    assert.match(text, /Currently speaking: Ama\./);
    assert.match(text, /Camera on: Ama\./);
    assert.match(text, /Sharing a screen: Kofi\./);
  });

  it("is empty when nothing is known", () => {
    assert.equal(rosterSummary([], undefined), "");
    assert.equal(rosterSummary([], "Participant"), "");
  });
});
