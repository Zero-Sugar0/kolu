import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eventMatchesFilter } from "@/lib/agent-events/filter-rules";

describe("eventMatchesFilter", () => {
  it("keeps events when no rules are set", () => {
    assert.equal(eventMatchesFilter({ type: "mail" }, {}), true);
  });

  it("drops events that miss an include rule", () => {
    assert.equal(
      eventMatchesFilter(
        { label: "inbox" },
        { include: { label: "priority" } }
      ),
      false
    );
  });

  it("drops events that match an exclude rule", () => {
    assert.equal(
      eventMatchesFilter({ label: "spam" }, { exclude: { label: "spam" } }),
      false
    );
  });
});
