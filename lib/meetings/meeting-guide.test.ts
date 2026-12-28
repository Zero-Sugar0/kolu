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
    assert.match(MEETING_GUIDE, /inspect_screen/);
  });

  it("lists the built-in tools, including reminders, memory and a silent owner ping", () => {
    for (const name of [
      "timerSet",
      "listTasks",
      "updateTask",
      "writeMemoryFile",
      "getTime",
      "calculate",
      "notifyOwner",
    ]) {
      assert.match(MEETING_GUIDE, new RegExp(name));
    }
    assert.match(MEETING_GUIDE, /Do not say that ping out loud/);
  });

  it("tells the agent to use known participant names and never invent one", () => {
    assert.match(MEETING_GUIDE, /meeting_roster/);
    assert.match(MEETING_GUIDE, /two or more people/);
    assert.match(MEETING_GUIDE, /one-on-one meeting/);
    assert.match(MEETING_GUIDE, /Never invent a name/);
  });

  it("tells the agent to answer greetings and speech-to-text variants of Yed", () => {
    assert.match(MEETING_GUIDE, /greetings, welcomes, direct questions/);
    assert.match(MEETING_GUIDE, /Ed, Yet, or Jed for Yed/);
    assert.match(
      MEETING_GUIDE,
      /side conversations between other participants/
    );
  });
});
