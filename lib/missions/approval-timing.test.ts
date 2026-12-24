import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APPROVAL_REMINDER_MS,
  APPROVAL_TTL_MS,
  approvalDeadline,
  nextApprovalWait,
} from "./rules";

const MINUTE = 60 * 1000;

describe("approvalDeadline", () => {
  it("uses expiresAt when the row has one", () => {
    const expiresAt = new Date("2026-01-02T00:00:00Z");
    const deadline = approvalDeadline({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      expiresAt,
    });
    assert.equal(deadline.getTime(), expiresAt.getTime());
  });

  it("gives legacy rows (no expiresAt) a seven-day limit", () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const deadline = approvalDeadline({ createdAt, expiresAt: null });
    assert.equal(
      deadline.getTime() - createdAt.getTime(),
      7 * 24 * 60 * MINUTE
    );
  });
});

describe("nextApprovalWait", () => {
  const now = Date.parse("2026-01-01T00:00:00Z");

  it("waits one reminder interval when plenty of time remains", () => {
    const wait = nextApprovalWait(now, now + APPROVAL_TTL_MS);
    assert.deepEqual(wait, {
      expired: false,
      waitMinutes: APPROVAL_REMINDER_MS / MINUTE,
    });
  });

  it("waits only until the deadline when it is closer than a reminder", () => {
    const wait = nextApprovalWait(now, now + 5 * MINUTE);
    assert.deepEqual(wait, { expired: false, waitMinutes: 5 });
  });

  it("rounds a partial minute up and never waits zero minutes", () => {
    const wait = nextApprovalWait(now, now + 10 * 1000);
    assert.deepEqual(wait, { expired: false, waitMinutes: 1 });
  });

  it("reports expired once the deadline has passed", () => {
    assert.deepEqual(nextApprovalWait(now, now), { expired: true });
    assert.deepEqual(nextApprovalWait(now, now - MINUTE), { expired: true });
  });

  it("the owner is reminded at least every reminder interval until expiry", () => {
    let t = now;
    const deadline = now + APPROVAL_TTL_MS;
    let steps = 0;
    for (;;) {
      const wait = nextApprovalWait(t, deadline);
      if (wait.expired) {
        break;
      }
      assert.ok(wait.waitMinutes * MINUTE <= APPROVAL_REMINDER_MS);
      t += wait.waitMinutes * MINUTE;
      steps += 1;
    }
    assert.equal(t >= deadline, true);
    assert.equal(steps, APPROVAL_TTL_MS / APPROVAL_REMINDER_MS);
  });
});
