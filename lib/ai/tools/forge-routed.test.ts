import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ROUTED } from "./forge-routed";

describe("routed capability specs", () => {
  it("has unique tool names and unique contracts", () => {
    const names = ROUTED.map((spec) => spec.name);
    const contracts = ROUTED.map((spec) => spec.contract);
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(contracts).size, contracts.length);
  });

  it("only refers to fields it declares in its identity groups", () => {
    for (const spec of ROUTED) {
      for (const group of spec.anyOf ?? []) {
        for (const key of group) {
          assert.ok(
            key in spec.fields,
            `${spec.name}: identity field ${key} is not declared`
          );
        }
      }
    }
  });

  it("gives every tool a summary that names its job", () => {
    for (const spec of ROUTED) {
      assert.ok(spec.summary.length > 40, `${spec.name} needs a real summary`);
    }
  });

  it("enables the verify header only on the finders that document it", () => {
    const verifying = ROUTED.filter((spec) => spec.verify)
      .map((spec) => spec.contract)
      .sort((a, b) => a.localeCompare(b));
    assert.deepEqual(verifying, [
      "people.email.find",
      "people.email.find.personal",
      "people.phone.find",
    ]);
  });
});
