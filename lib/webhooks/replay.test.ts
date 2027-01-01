import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createMemoryReplayStore,
  qstashJwtId,
  rememberWebhookDelivery,
  webhookAlreadyProcessed,
} from "./replay";

describe("webhook replay store", () => {
  it("treats a remembered delivery as a replay", async () => {
    const store = createMemoryReplayStore();
    assert.equal(await webhookAlreadyProcessed("polar", "msg_1", store), false);
    await rememberWebhookDelivery("polar", "msg_1", 60_000, store);
    assert.equal(await webhookAlreadyProcessed("polar", "msg_1", store), true);
    assert.equal(await webhookAlreadyProcessed("polar", "msg_2", store), false);
  });
});

describe("qstashJwtId", () => {
  it("reads jti from a JWT payload", () => {
    const payload = Buffer.from(JSON.stringify({ jti: "msg_abc" })).toString(
      "base64url"
    );
    assert.equal(qstashJwtId(`aaa.${payload}.sig`), "msg_abc");
  });

  it("returns null for a malformed token", () => {
    assert.equal(qstashJwtId("not-a-jwt"), null);
  });
});
