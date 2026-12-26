import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  QSTASH_ID_MAX_LENGTH,
  QSTASH_ID_PATTERN,
  qstashDeduplicationId,
  qstashId,
} from "./ids";

function assertSafe(id: string) {
  assert.match(id, QSTASH_ID_PATTERN);
  assert.equal(id.includes(":"), false);
  assert.ok(id.length > 0);
  assert.ok(id.length <= QSTASH_ID_MAX_LENGTH);
}

describe("qstashId", () => {
  it("keeps an already valid id unchanged", () => {
    assert.equal(
      qstashId("msg_14bfa726-22c1-44d6-b31c-1c13d08de972"),
      "msg_14bfa726-22c1-44d6-b31c-1c13d08de972"
    );
  });

  it("never emits a colon", () => {
    const id = qstashId("msg_14bfa726-22c1-44d6-b31c-1c13d08de972:0:2970123");
    assertSafe(id);
    assert.equal(id.includes(":"), false);
  });

  it("replaces other invalid characters", () => {
    const id = qstashId("recall/event?id#1");
    assertSafe(id);
  });

  it("keeps two different colon ids distinct", () => {
    const first = qstashId("meeting:abc");
    const second = qstashId("meeting_abc");
    assertSafe(first);
    assertSafe(second);
    assert.notEqual(first, second);
  });

  it("bounds a long id", () => {
    const id = qstashId(`msg_${"a".repeat(400)}`);
    assertSafe(id);
  });
});

describe("qstashDeduplicationId", () => {
  it("builds a sweep id the event worker can publish", () => {
    const id = qstashDeduplicationId(
      "msg_4e190dd3-1291-452c-8cab-c71014590ad7",
      0,
      2_970_123
    );
    assertSafe(id);
  });

  it("builds follow-up and forge ids without colons", () => {
    assertSafe(qstashDeduplicationId("meeting:abc"));
    assertSafe(qstashDeduplicationId("meeting:abc", "defer", 1));
    assertSafe(qstashDeduplicationId("forge", "call_1", 2));
  });

  it("keeps different part lists distinct", () => {
    assert.notEqual(
      qstashDeduplicationId("a", "b_c"),
      qstashDeduplicationId("a_b", "c")
    );
  });
});
