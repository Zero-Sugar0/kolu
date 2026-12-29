import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type FollowupPlan, followupPlanSchema } from "@/lib/followups/plan";
import {
  checkNote,
  followupItems,
  followupState,
  needsLiveRefresh,
  skipReason,
} from "@/lib/followups/view";

const plan: FollowupPlan = followupPlanSchema.parse({
  items: [
    {
      channel: null,
      contact: null,
      details: "Pull the signed policy.",
      draft: null,
      dueAt: null,
      kind: "quick",
      owner: null,
      title: "Find policy",
    },
    {
      channel: null,
      contact: null,
      details: "",
      draft: null,
      dueAt: null,
      kind: "task",
      owner: "Derek",
      title: "Sign contract",
    },
    {
      channel: "message",
      contact: "Mr. Calcium",
      details: "",
      draft: "Hi, the policy is attached.",
      dueAt: null,
      kind: "outside_contact",
      owner: null,
      title: "Send policy",
    },
  ],
  recap: null,
  summary: "Agreed to send the policy.",
});

describe("followupState", () => {
  it("is waiting while queued and working while running", () => {
    assert.equal(followupState({ error: null, status: "queued" }), "waiting");
    assert.equal(followupState({ error: null, status: "running" }), "working");
  });

  it("is done when it finished cleanly", () => {
    assert.equal(followupState({ error: null, status: "done" }), "done");
  });

  it("asks for a check when an earlier run's steps could not be confirmed", () => {
    assert.equal(
      followupState({
        error:
          "Could not confirm 1 step(s) from an earlier run. Please check them.",
        status: "done",
      }),
      "check"
    );
  });

  it("is failed when retries ran out", () => {
    assert.equal(followupState({ error: "boom", status: "failed" }), "failed");
  });
});

describe("needsLiveRefresh", () => {
  it("polls only while something can still change", () => {
    assert.equal(needsLiveRefresh(["done", "waiting"]), true);
    assert.equal(needsLiveRefresh(["working"]), true);
    assert.equal(needsLiveRefresh(["done", "check", "failed"]), false);
    assert.equal(needsLiveRefresh([]), false);
  });
});

describe("followupItems", () => {
  it("is empty before a plan exists", () => {
    assert.deepEqual(
      followupItems({ completed: [], plan: null, started: [] }),
      []
    );
  });

  it("does not count a created task as done until the task itself is finished", () => {
    const items = followupItems({
      completed: [0, 1, 2],
      linked: {
        0: { taskStatus: "open" },
        1: { approvalStatus: "pending" },
        2: { missionStatus: "active" },
      },
      plan,
      started: [0, 1, 2],
    });
    assert.equal(items[0]?.state, "working");
    assert.equal(items[1]?.state, "working");
    assert.equal(items[2]?.state, "working");
    const finished = followupItems({
      completed: [0, 1, 2],
      linked: {
        0: { taskStatus: "done" },
        1: { approvalStatus: "approved" },
        2: { missionStatus: "completed" },
      },
      plan,
      started: [0, 1, 2],
    });
    assert.equal(finished[0]?.state, "done");
    assert.equal(finished[1]?.state, "owner");
    assert.equal(finished[2]?.state, "done");
  });

  it("does not treat a created step with no linked ids as done", () => {
    const items = followupItems({
      completed: [0],
      plan,
      started: [0],
    });
    assert.equal(items[0]?.state, "working");
  });

  it("shows a failed mission as failed", () => {
    const items = followupItems({
      completed: [2],
      linked: { 2: { missionStatus: "failed" } },
      plan,
      started: [2],
    });
    assert.equal(items[2]?.state, "failed");
  });

  it("gives each item its kind, state and where to find it", () => {
    const items = followupItems({ completed: [], plan, started: [] });
    assert.deepEqual(
      items.map((item) => item.kind),
      ["Task", "Waiting for approval", "Quick action"]
    );
    assert.equal(items[0]?.where?.href, "/workbook?tab=tasks");
    assert.equal(items[1]?.where?.href, "/missions");
  });

  it("marks an interrupted non-task step as needing a check, not as working", () => {
    const items = followupItems({ completed: [], plan, started: [2] });
    assert.equal(items[2]?.state, "check");
  });

  it("does not mark an interrupted task as needing a check, since tasks are retried safely", () => {
    const items = followupItems({ completed: [], plan, started: [0] });
    assert.equal(items[0]?.state, "working");
  });

  it("shows an approval by its summary, so nothing outside is named as sent", () => {
    const items = followupItems({ completed: [], plan, started: [] });
    assert.match(items[1]?.title ?? "", /Nothing is sent until you approve/);
  });
});

describe("checkNote", () => {
  it("shows the note only for a follow-up that needs a check", () => {
    assert.equal(
      checkNote("Please check them.", "check"),
      "Please check them."
    );
    assert.equal(checkNote("Please check them.", "done"), null);
    assert.equal(checkNote(null, "check"), null);
  });
});

describe("skipReason", () => {
  it("shows why a finished follow-up did no work", () => {
    assert.equal(
      skipReason("This plan does not include follow-ups.", "done"),
      "This plan does not include follow-ups."
    );
    assert.equal(skipReason(null, "done"), null);
  });

  it("shows the waiting transcript reason while the follow-up is still queued", () => {
    assert.equal(
      skipReason("Waiting for a transcript.", "waiting"),
      "Waiting for a transcript."
    );
  });
});

describe("rejected approvals", () => {
  it("shows a rejected or expired approval as rejected or expired, not done", () => {
    const rejected = followupItems({
      completed: [1],
      linked: { 1: { approvalStatus: "rejected" } },
      plan,
      started: [1],
    });
    assert.equal(rejected[1]?.state, "rejected");
    const expired = followupItems({
      completed: [1],
      linked: { 1: { approvalStatus: "expired" } },
      plan,
      started: [1],
    });
    assert.equal(expired[1]?.state, "expired");
  });
});
