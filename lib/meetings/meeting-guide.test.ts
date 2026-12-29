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

  it("lets the agent answer out loud before any tool call", () => {
    assert.match(
      MEETING_GUIDE,
      /Answer a greeting or a direct question out loud first/
    );
    assert.match(MEETING_GUIDE, /Do not call a tool before that spoken reply/);
    assert.match(MEETING_GUIDE, /read_meeting_chat/);
    assert.match(MEETING_GUIDE, /inspect_screen/);
    assert.match(MEETING_GUIDE, /meeting_roster/);
    assert.match(MEETING_GUIDE, /notifyOwner/);
  });

  it("tells the agent to use a known name and never invent one", () => {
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

  it("asks the agent to contribute when useful and stay quiet otherwise", () => {
    assert.match(
      MEETING_GUIDE,
      /Contribute whenever the discussion gives you something useful to add/
    );
    assert.match(MEETING_GUIDE, /stay quiet when you have nothing new to add/);
    assert.match(
      MEETING_GUIDE,
      /Leave unrelated side conversations between other participants alone/
    );
  });

  it("acknowledges a later direct address without introducing itself again", () => {
    assert.match(
      MEETING_GUIDE,
      /after your introduction, acknowledge them briefly by first name/
    );
    assert.match(MEETING_GUIDE, /without introducing yourself again/);
  });
});
