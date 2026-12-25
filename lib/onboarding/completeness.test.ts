import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setupReminder } from "@/lib/onboarding/completeness";
import {
  isCurrencyCode,
  STARTER_WEEK,
  serializeWeekHours,
} from "../voice/business";
import { missingSetup, type SetupAnswers } from "./completeness";

const complete: SetupAnswers = {
  currency: "USD",
  description: "We repair and sell bicycles.",
  hours: serializeWeekHours(STARTER_WEEK),
  industry: "Bicycle repair",
  name: "Pedal Works",
  timeZone: "America/New_York",
};

describe("missingSetup", () => {
  it("reports nothing when every required answer is filled", () => {
    assert.deepEqual(missingSetup(complete), []);
  });

  it("lists each empty answer in form order", () => {
    assert.deepEqual(
      missingSetup({ ...complete, currency: "", industry: "  ", name: "" }),
      ["Business name", "Industry", "Currency"]
    );
  });

  it("treats hours with every day closed as missing", () => {
    const closed = serializeWeekHours({
      fri: null,
      mon: null,
      sat: null,
      sun: null,
      thu: null,
      tue: null,
      wed: null,
    });
    assert.deepEqual(missingSetup({ ...complete, hours: closed }), [
      "Working hours",
    ]);
  });

  it("treats empty hours as missing, not as the default week", () => {
    assert.deepEqual(missingSetup({ ...complete, hours: "" }), [
      "Working hours",
    ]);
  });
});

describe("isCurrencyCode", () => {
  it("accepts real ISO currency codes", () => {
    assert.equal(isCurrencyCode("USD"), true);
    assert.equal(isCurrencyCode("GHS"), true);
  });

  it("refuses codes that are not currencies", () => {
    assert.equal(isCurrencyCode("ZZZ9"), false);
    assert.equal(isCurrencyCode(""), false);
    assert.equal(isCurrencyCode("usd"), false);
  });
});

describe("the note for a skipped setup", () => {
  it("lists the missing required facts for Yed to ask about", () => {
    const note = setupReminder(["Currency", "Working hours"]);
    assert.ok(note);
    assert.match(note, /Currency, Working hours/);
    assert.match(note, /askQuestionnaire/);
  });

  it("is absent when nothing is missing", () => {
    assert.equal(setupReminder([]), null);
  });
});
