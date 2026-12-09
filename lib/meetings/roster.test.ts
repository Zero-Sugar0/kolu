import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyParticipantEvent, rosterSummary } from "@/lib/meetings/roster";

const BOT = "Yed — Business Teammate";

describe("applyParticipantEvent", () => {
  it("adds a person on join and marks them gone on leave", () => {
    let roster = applyParticipantEvent(
      [],
      { id: 7, name: "Seyyid Annan", type: "participant_events.join" },
      BOT
    );
    assert.deepEqual(roster, [{ id: 7, name: "Seyyid Annan", present: true }]);
    roster = applyParticipantEvent(
      roster,
      { id: 7, name: "Seyyid Annan", type: "participant_events.leave" },
      BOT
    );
    assert.deepEqual(roster, [{ id: 7, name: "Seyyid Annan", present: false }]);
  });

  it("does not bring someone back on an update", () => {
    const roster = [{ id: 7, name: "Ama", present: false }];
    assert.equal(
      applyParticipantEvent(
        roster,
        { id: 7, name: "Ama", type: "participant_events.update" },
        BOT
      ),
      roster
    );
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

  it("is empty when nothing is known", () => {
    assert.equal(rosterSummary([], undefined), "");
    assert.equal(rosterSummary([], "Participant"), "");
  });
});
