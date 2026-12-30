import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_MEMORY_FILE_NAMES,
  isSeededMemoryContent,
} from "@/lib/business/memory-defaults";
import {
  isDecisionMemoryKey,
  MEMORY_POLICY,
} from "@/lib/business/memory-policy";

describe("memory policy", () => {
  it("names the three stores and what never goes into memory", () => {
    assert.match(MEMORY_POLICY, /saveMemory/);
    assert.match(MEMORY_POLICY, /knowledgeSearch/);
    assert.match(MEMORY_POLICY, /brand-voice/);
    assert.match(MEMORY_POLICY, /editMemoryFile/);
    assert.match(MEMORY_POLICY, /Never save secrets/);
    assert.match(MEMORY_POLICY, /approval logs/);
  });

  it("hides leftover approval keys", () => {
    assert.equal(isDecisionMemoryKey("decision:abc"), true);
    assert.equal(isDecisionMemoryKey("invoice-copy-sam"), false);
  });
});

describe("default memory files", () => {
  it("seeds business files beyond instructions, profile, and notes", () => {
    for (const name of [
      "instructions",
      "profile",
      "notes",
      "business",
      "brand-voice",
      "team",
      "goals",
      "customers-notes",
    ]) {
      assert.equal(DEFAULT_MEMORY_FILE_NAMES.includes(name), true, name);
    }
  });

  it("recognizes the seeded profile text", () => {
    assert.equal(
      isSeededMemoryContent("profile", "# Profile\n\nNothing recorded yet."),
      true
    );
    assert.equal(
      isSeededMemoryContent("profile", "# Profile\n\nOwner: Ada"),
      false
    );
  });
});
