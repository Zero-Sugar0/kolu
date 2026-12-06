import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentColumns, agentInputSchema } from "./schemas";

const valid = {
  apps: [],
  businessDescription: "Bicycle repairs",
  businessName: "Pedal Works",
  greeting: "Hello",
  mayDo: "Book repairs",
  mayNotDo: "Quote prices",
  name: "Ama",
  think: "anthropic:claude-haiku-4-5",
  transferNumber: "",
  voice: "flux-alexis-en",
};

describe("agentInputSchema", () => {
  it("accepts a complete agent and maps the brain to its provider and model", () => {
    const parsed = agentInputSchema.parse(valid);
    const columns = agentColumns(parsed);
    assert.equal(columns.thinkProvider, "anthropic");
    assert.equal(columns.thinkModel, "claude-haiku-4-5");
    assert.equal(columns.transferNumber, null);
  });

  it("rejects an unknown voice or brain", () => {
    assert.equal(
      agentInputSchema.safeParse({ ...valid, voice: "aura-9-x" }).success,
      false
    );
    assert.equal(
      agentInputSchema.safeParse({ ...valid, think: "x:y" }).success,
      false
    );
  });

  it("requires the business name the caller hears", () => {
    assert.equal(
      agentInputSchema.safeParse({ ...valid, businessName: "  " }).success,
      false
    );
  });

  it("requires a name", () => {
    assert.equal(
      agentInputSchema.safeParse({ ...valid, name: "   " }).success,
      false
    );
  });

  it("accepts a transfer number only in full international form", () => {
    assert.equal(
      agentInputSchema.safeParse({ ...valid, transferNumber: "+233200000000" })
        .success,
      true
    );
    assert.equal(
      agentInputSchema.safeParse({ ...valid, transferNumber: "0200000000" })
        .success,
      false
    );
  });
});
