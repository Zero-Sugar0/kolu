import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { buyNumber, searchAvailableNumbers } from "@/lib/voice/twilio";

const account = {
  accountSid: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  authToken: "token",
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("searchAvailableNumbers", () => {
  it("asks Twilio for Canadian local numbers with the area code", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((input: RequestInfo | URL) => {
      urls.push(String(input));
      return Promise.resolve(
        Response.json({
          available_phone_numbers: [
            {
              iso_country: "CA",
              locality: "Toronto",
              phone_number: "+14165550100",
              region: "ON",
            },
          ],
        })
      );
    }) as typeof fetch;

    const numbers = await searchAvailableNumbers(account, {
      areaCode: "416",
      country: "CA",
      kind: "local",
    });

    assert.equal(urls.length, 1);
    assert.match(urls[0] ?? "", /AvailablePhoneNumbers\/CA\/Local\.json/);
    assert.match(urls[0] ?? "", /AreaCode=416/);
    assert.deepEqual(numbers, [
      {
        country: "CA",
        e164: "+14165550100",
        kind: "local",
        locality: "Toronto",
        region: "ON",
      },
    ]);
  });

  it("asks Twilio for US local numbers by default-compatible search", async () => {
    const urls: string[] = [];
    globalThis.fetch = ((input: RequestInfo | URL) => {
      urls.push(String(input));
      return Promise.resolve(Response.json({ available_phone_numbers: [] }));
    }) as typeof fetch;

    await searchAvailableNumbers(account, {
      areaCode: "415",
      country: "US",
      kind: "local",
    });

    assert.match(urls[0] ?? "", /AvailablePhoneNumbers\/US\/Local\.json/);
    assert.match(urls[0] ?? "", /AreaCode=415/);
  });
});

describe("buyNumber", () => {
  it("purchases the E.164 number Twilio returned, including Canadian +1 numbers", async () => {
    let body = "";
    globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      body = String(init?.body ?? "");
      return Promise.resolve(
        Response.json({
          phone_number: "+16045550100",
          sid: "PNxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        })
      );
    }) as typeof fetch;

    const bought = await buyNumber(account, "+16045550100", {
      statusCallback: "https://app.example.com/api/voice/status",
      voiceUrl: "https://bridge.example.com/twilio/voice",
    });

    assert.equal(bought.e164, "+16045550100");
    assert.match(body, /PhoneNumber=%2B16045550100/);
  });
});
