import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  agentBrief,
  GENERAL_BRIEF,
  MEETING_BUILTIN_TOOLS,
} from "@/lib/meetings/agent-brief";

const agent = {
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

const BUILTIN_NAMES = [
  "send_meeting_chat",
  "read_meeting_chat",
  "meeting_roster",
  "inspect_screen",
  "share_meeting_media",
  "create_task",
  "listTasks",
  "updateTask",
  "timerSet",
  "timerList",
  "listMemory",
  "listMemoryFiles",
  "searchMemoryFiles",
  "readMemoryFile",
  "writeMemoryFile",
  "editMemoryFile",
  "getTime",
  "dateMath",
  "calculate",
  "notifyOwner",
  "leave_meeting",
];

describe("agentBrief", () => {
  it("is the general brief when there is no agent", () => {
    assert.equal(agentBrief(null), GENERAL_BRIEF);
    assert.match(GENERAL_BRIEF, /no connected-app tools/);
    assert.doesNotMatch(GENERAL_BRIEF, /any app the owner has connected/);
  });

  it("includes every part of the agent that is filled in", () => {
    const text = agentBrief(agent);
    assert.match(text, /You are Support agent\. Helps customers\./);
    assert.match(text, /Who you talk to: Customers/);
    assert.match(text, /How you sound: Warm\./);
    assert.match(text, /You may: Look up tickets\./);
    assert.match(text, /You must not: Promise refunds\./);
    assert.match(text, /Stop and ask the owner when: Any refund\./);
    assert.match(text, /Background you should know: Refunds take 5 days\./);
    assert.match(text, /The apps you can use: Zendesk\./);
  });

  it("tells a custom agent about the live meeting tools and its apps", () => {
    const text = agentBrief(agent);
    assert.match(text, /built-in meeting tools/);
    for (const name of BUILTIN_NAMES) {
      assert.match(text, new RegExp(name));
    }
    assert.match(text, /meeting_roster/);
    assert.match(text, /notifyOwner/);
    assert.match(text, /The apps you can use: Zendesk\./);
    assert.match(MEETING_BUILTIN_TOOLS, /notifyOwner/);
  });

  it("leaves out empty parts and says when there are no apps", () => {
    const text = agentBrief({ ...agent, apps: [], background: "  ", tone: "" });
    assert.doesNotMatch(text, /How you sound/);
    assert.doesNotMatch(text, /Background/);
    assert.match(text, /no connected apps/);
    assert.match(text, /built-in meeting tools/);
  });
});
