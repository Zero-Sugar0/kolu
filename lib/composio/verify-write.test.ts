import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attachWriteVerification,
  isHighValueWrite,
} from "@/lib/composio/verify-write";

describe("read-after-write verification", () => {
  it("flags email, CRM and calendar writes", () => {
    assert.equal(isHighValueWrite("GMAIL_SEND_EMAIL"), true);
    assert.equal(isHighValueWrite("HUBSPOT_UPDATE_CONTACT"), true);
    assert.equal(isHighValueWrite("GOOGLECALENDAR_CREATE_EVENT"), true);
    assert.equal(isHighValueWrite("GMAIL_FETCH_EMAILS"), false);
  });

  it("attaches a verify-next instruction to a write result", () => {
    const result = attachWriteVerification("GMAIL_SEND_EMAIL", {
      successful: true,
    }) as { verificationRequired?: boolean; verifyNext?: string };
    assert.equal(result.verificationRequired, true);
    assert.match(result.verifyNext ?? "", /re-read the record/);
  });
});
