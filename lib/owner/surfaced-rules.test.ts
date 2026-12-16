import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalSubject,
  freshSubjects,
  RESURFACE_AFTER_MS,
  taskSubject,
} from "@/lib/owner/surfaced-rules";

const now = new Date("2026-12-10T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

describe("freshSubjects", () => {
  it("treats an item never shown as fresh", () => {
    const fresh = freshSubjects(["task:a:overdue"], new Map(), now);
    assert.deepEqual([...fresh], ["task:a:overdue"]);
  });

  it("skips an item shown within the last day", () => {
    const surfaced = new Map([["task:a:overdue", hoursAgo(1)]]);
    assert.equal(
      freshSubjects(["task:a:overdue"], surfaced, now).size,
      0,
      "an item shown an hour ago is not new"
    );
  });

  it("shows an item again once the window has passed", () => {
    const surfaced = new Map([["task:a:overdue", hoursAgo(25)]]);
    assert.ok(
      freshSubjects(["task:a:overdue"], surfaced, now).has("task:a:overdue")
    );
  });

  it("counts exactly the window length as due again", () => {
    const at = new Date(now.getTime() - RESURFACE_AFTER_MS);
    const surfaced = new Map([["task:a:overdue", at]]);
    assert.ok(
      freshSubjects(["task:a:overdue"], surfaced, now).has("task:a:overdue")
    );
  });

  it("treats a task that just went overdue as new, even if its due-soon form was shown", () => {
    const dueSoon = taskSubject("a", "due-soon");
    const overdue = taskSubject("a", "overdue");
    assert.notEqual(dueSoon, overdue);
    const surfaced = new Map([[dueSoon, hoursAgo(2)]]);
    assert.ok(freshSubjects([overdue], surfaced, now).has(overdue));
  });

  it("keeps each approval separate from tasks", () => {
    assert.equal(approvalSubject("x"), "approval:x");
    assert.notEqual(approvalSubject("x"), taskSubject("x", "overdue"));
  });
});
