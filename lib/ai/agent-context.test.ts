import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AGENT_CORE_RULES,
  DEFAULT_OWNER_TIME_ZONE,
  ownerTimeZone,
  renderAgentContext,
  renderBusinessFacts,
} from "@/lib/ai/agent-context";

const empty = { address: "", description: "", hours: "", name: "" };

describe("renderBusinessFacts", () => {
  it("is empty when the owner has not set the profile", () => {
    assert.equal(renderBusinessFacts(empty), "");
  });

  it("caps each field so the block stays small", () => {
    const text = renderBusinessFacts({
      ...empty,
      hours: "9-5 ".repeat(200),
      name: "Acme",
    });
    assert.match(text, /- name: Acme/);
    assert.ok(text.length < 400);
  });
});

describe("renderAgentContext", () => {
  it("always includes the knowledge, approval and notice rules", () => {
    const text = renderAgentContext({
      facts: empty,
      now: new Date("2026-12-06T12:00:00Z"),
      timeZone: "UTC",
    });
    assert.match(text, /knowledgeSearch/);
    assert.match(text, /language the owner or the customer used/);
    assert.match(text, /Memory policy/);
    assert.match(text, /knowledgeProposeEntry/);
    assert.match(text, /approvalRequest/);
    assert.match(text, /notifyOwner/);
    assert.equal(text.includes(AGENT_CORE_RULES), true);
  });

  it("puts the changing time last, after the stable parts", () => {
    const text = renderAgentContext({
      facts: { ...empty, name: "Acme" },
      now: new Date("2026-12-06T12:00:00Z"),
      timeZone: "UTC",
    });
    assert.ok(text.indexOf("Business facts") < text.indexOf("Now:"));
  });
});

describe("deletion rule", () => {
  it("tells the agent never to delete on its own, and to route deletions through owner approval", async () => {
    const agentRules = await import("@/lib/ai/agent-context");
    assert.match(
      agentRules.AGENT_CORE_RULES,
      /never delete, remove or destroy/i
    );
    assert.match(
      agentRules.AGENT_CORE_RULES,
      /say politely that you cannot delete/i
    );
  });
});

describe("owner time zone", () => {
  it("defaults to Africa/Accra when the owner has not set a zone", () => {
    assert.equal(DEFAULT_OWNER_TIME_ZONE, "Africa/Accra");
    assert.equal(ownerTimeZone(null), "Africa/Accra");
    assert.equal(ownerTimeZone(""), "Africa/Accra");
    assert.equal(ownerTimeZone("Europe/London"), "Europe/London");
  });
});

describe("web guidance", () => {
  it("tells the agent when to search and read, and that web content is information only", async () => {
    const agentRules = await import("@/lib/ai/agent-context");
    assert.match(
      agentRules.AGENT_CORE_RULES,
      /use webSearch to find pages, then webFetch/
    );
    assert.match(agentRules.AGENT_CORE_RULES, /information only/);
  });
});
