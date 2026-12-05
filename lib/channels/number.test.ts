import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeIMessageNumber } from "@/lib/channels/providers";

describe("normalizeIMessageNumber", () => {
  it("accepts the full number and tidies common pasting", () => {
    assert.equal(normalizeIMessageNumber("+15551234567"), "+15551234567");
    assert.equal(
      normalizeIMessageNumber(" +1 (555) 123-4567 "),
      "+15551234567"
    );
    assert.equal(normalizeIMessageNumber("+1.555.123.4567"), "+15551234567");
  });

  it("rejects a number without the country code or with letters", () => {
    assert.equal(normalizeIMessageNumber("5551234567"), null);
    assert.equal(normalizeIMessageNumber("+1 555 abc"), null);
    assert.equal(normalizeIMessageNumber("+0123456789"), null);
  });

  it("treats an empty value as not set", () => {
    assert.equal(normalizeIMessageNumber(""), null);
    assert.equal(normalizeIMessageNumber(undefined), null);
  });
});
