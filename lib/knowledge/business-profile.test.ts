import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMPTY_BUSINESS } from "@/lib/voice/business";
import {
  PROFILE_TITLE,
  profileEntries,
  profileText,
} from "./business-profile-core";

describe("business settings in the knowledge base", () => {
  it("includes the website, hours and policies that chat could not see before", () => {
    const text = profileText({
      ...EMPTY_BUSINESS,
      domain: "pedalworks.example",
      hours: "Mon to Fri, 9 to 5",
      name: "Pedal Works",
      policies: "Refunds within 14 days of purchase.",
    });
    assert.match(text, /Website: pedalworks\.example/);
    assert.match(text, /Working hours: Mon to Fri, 9 to 5/);
    assert.match(text, /Refunds within 14 days/);
  });

  it("produces no entries for empty settings", () => {
    assert.deepEqual(profileEntries(EMPTY_BUSINESS), []);
  });

  it("uses the reserved title for a single entry", () => {
    const [entry] = profileEntries({ ...EMPTY_BUSINESS, name: "Pedal Works" });
    assert.equal(entry.title, PROFILE_TITLE);
  });
});
