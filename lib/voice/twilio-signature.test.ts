import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isValidTwilioSignature } from "./twilio-signature";

// Twilio's documented example: token 12345, the URL and parameters below.
const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
const params = {
  Caller: "+14158675309",
  CallSid: "CA1234567890ABCDE",
  Digits: "1234",
  From: "+14158675309",
  To: "+18005551212",
};

describe("isValidTwilioSignature", () => {
  it("accepts Twilio's documented example", () => {
    assert.equal(
      isValidTwilioSignature(
        "12345",
        url,
        params,
        "RSOYDt4T1cUTdK1PDd93/VVr8B8="
      ),
      true
    );
  });

  it("rejects changed parameters or a wrong token", () => {
    assert.equal(
      isValidTwilioSignature(
        "12345",
        url,
        { ...params, Digits: "9" },
        "RSOYDt4T1cUTdK1PDd93/VVr8B8="
      ),
      false
    );
    assert.equal(
      isValidTwilioSignature(
        "other",
        url,
        params,
        "RSOYDt4T1cUTdK1PDd93/VVr8B8="
      ),
      false
    );
  });
});
