import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMeetingBrief } from "@/lib/meetings/meeting-guide";

const tools = [
  "send_meeting_chat",
  "knowledgeSearch",
  "inspect_screen",
  "leave_meeting",
  "notifyOwner",
];

const greeting =
  "Hi everyone, I'm Yed, Zilo's assistant. I'm joining on Zilo's behalf to discuss last quarter's losses.";

const assignedAgent = {
  apps: [{ name: "Zendesk" }],
  audience: "Customers",
  background: "Refunds take 5 days.",
  escalation: "Any refund.",
  mayDo: "Look up tickets.",
  mayNotDo: "Promise refunds.",
  name: "Support agent",
  role: "Helps customers.",
  tone: "Warm.",
};

describe("buildMeetingBrief", () => {
  it("templates owner, business, topic, instructions, and greeting", () => {
    const brief = buildMeetingBrief({
      businessName: "SelitHub",
      greeting,
      ownerName: "Zilo Khan",
      purpose: "last quarter's losses",
      purposeInstructions: "handle it for me",
      toolNames: tools,
    });
    assert.match(brief, /You are Yed, Zilo's assistant at SelitHub/);
    assert.match(brief, /Purpose from Zilo: last quarter's losses/);
    assert.match(brief, /Private instructions from Zilo/);
    assert.match(brief, /handle it for me/);
    assert.match(
      brief,
      /with exactly: 'Hi everyone, I'm Yed, Zilo's assistant/
    );
    assert.match(brief, /Say nothing else and call no tools/);
    assert.match(brief, /including after a tool returns/);
    assert.match(brief, /contradicts a figure or statement from earlier/);
    assert.match(brief, /where each participant wants those materials sent/);
    assert.match(brief, /read it back and wait for them to confirm/);
    assert.equal(brief.includes(greeting), true);
  });

  it("uses the no-purpose section and omits private instructions when none were given", () => {
    const brief = buildMeetingBrief({
      businessName: "SelitHub",
      greeting: "Hi everyone, I'm Yed, Zilo's assistant.",
      ownerName: "Zilo",
      toolNames: tools,
    });
    assert.match(
      brief,
      /No specific purpose was given. Follow the discussion and contribute when you have something useful to add./
    );
    assert.doesNotMatch(brief, /Private instructions from/);
    assert.match(brief, /Hi everyone, I'm Yed, Zilo's assistant/);
  });

  it("falls back when the owner name is missing or looks like an email", () => {
    const missing = buildMeetingBrief({
      businessName: "SelitHub",
      greeting: "Hi everyone, I'm Yed from SelitHub.",
      toolNames: tools,
    });
    assert.match(missing, /You are Yed from SelitHub/);
    assert.match(
      missing,
      /Represent the owner within your existing permissions/
    );
    const email = buildMeetingBrief({
      greeting: "Hi everyone, I'm Yed.",
      ownerName: "zilo@example.com",
      toolNames: tools,
    });
    assert.match(
      email,
      /You are Yed, attending this live multi-person meeting/
    );
    assert.doesNotMatch(email, /zilo@example.com/);
    assert.doesNotMatch(email, / at SelitHub/);
  });

  it("omits the business clause when the business name is unknown", () => {
    const brief = buildMeetingBrief({
      greeting: "Hi everyone, I'm Yed, Zilo's assistant.",
      ownerName: "Zilo",
      toolNames: tools,
    });
    assert.match(brief, /You are Yed, Zilo's assistant, attending/);
    assert.doesNotMatch(brief, / at SelitHub/);
    assert.match(brief, /work for the business/);
  });

  it("inserts an assigned agent brief and lists that agent's apps", () => {
    const brief = buildMeetingBrief({
      agent: assignedAgent,
      businessName: "SelitHub",
      greeting: "Hi everyone, I'm Support agent, Zilo's assistant.",
      ownerName: "Zilo",
      toolNames: [...tools, "zendesk_search"],
    });
    assert.match(brief, /You are Support agent, Zilo's assistant at SelitHub/);
    assert.match(brief, /You are Support agent. Helps customers./);
    assert.match(
      brief,
      /This meeting uses Support agent. Connected apps: Zendesk./
    );
    assert.match(brief, /zendesk_search/);
    assert.doesNotMatch(brief, /no assigned agent/);
  });

  it("builds the tools list from the tools actually available", () => {
    const brief = buildMeetingBrief({
      greeting: "Hi everyone, I'm Yed.",
      toolNames: ["knowledgeSearch", "leave_meeting"],
    });
    assert.match(brief, /Available tools: knowledgeSearch and leave_meeting./);
    assert.doesNotMatch(brief, /timerSet/);
    assert.match(brief, /no assigned agent/);
  });

  it("keeps the tool-critical meeting rules", () => {
    const brief = buildMeetingBrief({
      greeting: "Hi everyone, I'm Yed.",
      ownerName: "Zilo",
      toolNames: tools,
    });
    assert.match(brief, /search with knowledgeSearch/);
    assert.match(brief, /read_meeting_chat/);
    assert.match(brief, /inspect_screen/);
    assert.match(brief, /meeting_roster/);
    assert.match(brief, /notifyOwner \(a silent ping to the owner\)/);
    assert.match(brief, /list that day's events on every calendar/);
    assert.match(brief, /including holidays/);
    assert.match(brief, /Check opening hours before agreeing a visit/);
    assert.match(brief, /follow-up task for Zilo/);
    assert.match(brief, /Never invent a name/);
    assert.match(brief, /Ed, Yet, or Jed/);
    assert.doesNotMatch(brief, /Seyyid/);
  });
});
