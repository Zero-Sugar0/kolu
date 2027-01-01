import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categoryForSkill } from "@/lib/skills/categories";

describe("skill categories", () => {
  it("maps business skills to categories instead of first letters", () => {
    assert.equal(categoryForSkill("gmail"), "email");
    assert.equal(categoryForSkill("google-calendar"), "calendar");
    assert.equal(categoryForSkill("hubspot"), "crm");
    assert.equal(categoryForSkill("quickbooks"), "accounting");
    assert.equal(categoryForSkill("business-operations"), "operations");
    assert.notEqual(categoryForSkill("gmail"), "g");
  });
});
