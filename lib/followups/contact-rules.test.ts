import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attendeesFromCalendarPayload,
  callCounterpartyNumber,
  contactNeedsVerifiedEmail,
  normalizeAddress,
  phonesFromLeadProfile,
} from "@/lib/followups/contact-rules";

describe("normalizeAddress", () => {
  it("keeps a lowercased email or an E.164 phone", () => {
    assert.deepEqual(normalizeAddress("Pat@Example.COM"), {
      addressKey: "pat@example.com",
      addressKind: "email",
    });
    assert.deepEqual(normalizeAddress("+233201234567"), {
      addressKey: "+233201234567",
      addressKind: "phone",
    });
  });

  it("does not invent an address from a name", () => {
    assert.equal(normalizeAddress("Ama Mensah"), null);
  });
});

describe("attendeesFromCalendarPayload", () => {
  it("reads Google and Outlook attendee emails and ignores name-only rows", () => {
    const attendees = attendeesFromCalendarPayload({
      raw: {
        attendees: [
          { displayName: "Ama Mensah", email: "ama@selithub.test" },
          {
            emailAddress: { address: "kofi@selithub.test", name: "Kofi" },
          },
          { displayName: "Name Only" },
        ],
      },
    });
    assert.deepEqual(
      attendees.map((item) => item.email),
      ["ama@selithub.test", "kofi@selithub.test"]
    );
  });
});

describe("callCounterpartyNumber", () => {
  it("uses the call's actual number", () => {
    assert.equal(
      callCounterpartyNumber({
        direction: "inbound",
        fromNumber: "+15550001111",
        toNumber: "+15550002222",
      }),
      "+15550001111"
    );
  });
});

describe("phonesFromLeadProfile", () => {
  it("reads E.164 phones and ignores names or local numbers", () => {
    assert.deepEqual(
      phonesFromLeadProfile({
        mobile: "+233201234567",
        name: "Ama Mensah",
        phone: "0201234567",
      }),
      ["+233201234567"]
    );
    assert.deepEqual(phonesFromLeadProfile({ phone: "Ama Mensah" }), []);
  });
});

describe("contactNeedsVerifiedEmail", () => {
  it("is true only when a phone is known and no email is stored", () => {
    assert.equal(
      contactNeedsVerifiedEmail({ emails: [], phones: ["+15550001111"] }),
      true
    );
    assert.equal(
      contactNeedsVerifiedEmail({
        emails: ["ama@example.test"],
        phones: ["+15550001111"],
      }),
      false
    );
  });
});
