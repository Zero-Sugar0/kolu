import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatModelError } from "@/lib/ai/model-errors";
import { billingRefusalFrom } from "@/lib/billing/chat-refusal";
import { getMessageByErrorCode } from "@/lib/errors";

describe("billing refusals", () => {
  it("recognises the exact sentence the server sends for each code", () => {
    for (const code of ["credits:chat", "plan:chat", "model:chat"] as const) {
      const message = getMessageByErrorCode(code);
      assert.deepEqual(billingRefusalFrom(message), { code, message });
    }
  });

  it("recognises the JSON body of a refused request", () => {
    const body = JSON.stringify({
      code: "credits:chat",
      message: getMessageByErrorCode("credits:chat"),
    });
    assert.equal(billingRefusalFrom(body)?.code, "credits:chat");
  });

  it("recognises a reply that stopped part way through", () => {
    assert.equal(
      billingRefusalFrom("Chat stopped: credits:chat")?.code,
      "credits:chat"
    );
  });

  it("leaves every other error alone", () => {
    assert.equal(billingRefusalFrom("Something unrelated broke"), null);
    assert.equal(billingRefusalFrom('{"code":"rate_limit:chat"}'), null);
    assert.equal(billingRefusalFrom(""), null);
  });
});

describe("mid-reply refusals on the server", () => {
  it("shows the owner the credits sentence, not the generic model error", () => {
    const message = formatModelError(
      new Error("credits:chat"),
      "Claude Sonnet 5.5"
    );
    assert.equal(message, getMessageByErrorCode("credits:chat"));
    assert.doesNotMatch(message, /couldn't respond/);
  });

  it("maps the durable path's wrapped code too", () => {
    const message = formatModelError(
      new Error("Chat stopped: plan:chat"),
      "Model"
    );
    assert.equal(message, getMessageByErrorCode("plan:chat"));
  });

  it("keeps the generic message for any other failure", () => {
    const message = formatModelError(new Error("socket hang up"), "Model");
    assert.match(message, /couldn't respond/);
  });
});
