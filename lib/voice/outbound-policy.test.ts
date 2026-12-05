import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkOutboundDestination } from "@/lib/voice/outbound-policy";

const base = {
  callerNumber: "+233201234567",
  direction: "inbound" as const,
  transferNumber: "+233209876543",
};

describe("checkOutboundDestination", () => {
  it("allows a callback to the caller on an inbound call", () => {
    assert.equal(
      checkOutboundDestination({ ...base, to: "+233201234567" }).ok,
      true
    );
  });

  it("allows the business's transfer number", () => {
    assert.equal(
      checkOutboundDestination({ ...base, to: "+233209876543" }).ok,
      true
    );
  });

  it("refuses any other number", () => {
    const result = checkOutboundDestination({ ...base, to: "+12025550123" });
    assert.equal(result.ok, false);
  });

  it("does not allow a callback on an outbound call, only the transfer number", () => {
    const result = checkOutboundDestination({
      ...base,
      direction: "outbound",
      to: "+233201234567",
    });
    assert.equal(result.ok, false);
  });

  it("refuses a malformed number", () => {
    assert.equal(
      checkOutboundDestination({ ...base, to: "0201234567" }).ok,
      false
    );
  });

  it("refuses everything when no transfer number is set and the caller is unknown", () => {
    const result = checkOutboundDestination({
      callerNumber: "unknown",
      direction: "inbound",
      to: "+233209876543",
      transferNumber: null,
    });
    assert.equal(result.ok, false);
  });
});
