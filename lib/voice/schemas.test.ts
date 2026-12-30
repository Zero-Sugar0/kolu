import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentColumns, agentInputSchema, buyNumberSchema } from "./schemas";

const valid = {
  apps: [],
  greeting: "Hello",
  mayDo: "Book repairs",
  mayNotDo: "Quote prices",
  name: "Ama",
  think: "anthropic:claude-haiku-5-5",
  transferNumber: "",
  voice: "flux-alexis-en",
};

describe("agentInputSchema", () => {
  it("accepts a complete agent and maps the brain to its provider and model", () => {
    const parsed = agentInputSchema.parse(valid);
    const columns = agentColumns(parsed);
    assert.equal(columns.thinkProvider, "anthropic");
    assert.equal(columns.thinkModel, "claude-haiku-5-5");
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

describe("buyNumberSchema", () => {
  it("defaults a missing country to the United States", () => {
    const parsed = buyNumberSchema.parse({ e164: "+14155550100" });
    assert.equal(parsed.country, "US");
  });

  it("accepts Canada and a Canadian number", () => {
    const parsed = buyNumberSchema.parse({
      country: "ca",
      e164: "+14165550100",
    });
    assert.equal(parsed.country, "CA");
    assert.equal(parsed.e164, "+14165550100");
  });

  it("rejects a country Yed does not sell", () => {
    assert.equal(
      buyNumberSchema.safeParse({ country: "GB", e164: "+442071838750" })
        .success,
      false
    );
  });
});
