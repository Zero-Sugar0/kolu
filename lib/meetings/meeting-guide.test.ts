import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MEETING_GUIDE } from "@/lib/meetings/meeting-guide";

describe("MEETING_GUIDE", () => {
  it("tells the agent not to promise an action it has no tool for", () => {
    assert.match(MEETING_GUIDE, /no tool in your list can do/);
    assert.match(MEETING_GUIDE, /create a follow-up task/);
  });

  it("requires a calendar check before booking", () => {
    assert.match(MEETING_GUIDE, /Before booking a calendar event/);
  });

  it("requires knowledge search and does not hard-code a greeting name", () => {
    assert.match(MEETING_GUIDE, /knowledgeSearch/);
    assert.doesNotMatch(MEETING_GUIDE, /Seyyid/);
  });

  it("does not let the agent claim unfinished work", () => {
    assert.match(
      MEETING_GUIDE,
      /Never say the work is done until the tool has returned a result/
    );
  });

  it("tells the agent to read meeting chat and the live roster", () => {
    assert.match(MEETING_GUIDE, /read_meeting_chat/);
    assert.match(MEETING_GUIDE, /meeting_roster/);
  });
});
