import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FOLLOWUP_MAX_ITEMS,
  type FollowupPlan,
  followupPlanSchema,
  planSteps,
} from "@/lib/followups/plan";

const base = {
  channel: null,
  contact: null,
  details: "",
  draft: null,
  dueAt: null,
  owner: null,
} as const;

function plan(items: Partial<FollowupPlan["items"][number]>[]): FollowupPlan {
  return {
    items: items.map((item) => ({
      ...base,
      kind: "task",
      title: "x",
      ...item,
    })),
    summary: "Agreed the next steps.",
  };
}

describe("followupPlanSchema", () => {
  it("accepts a well-formed plan", () => {
    const parsed = followupPlanSchema.safeParse(
      plan([{ title: "Send the policy" }])
    );
    assert.equal(parsed.success, true);
  });

  it("rejects more items than the cap", () => {
    const items = Array.from({ length: FOLLOWUP_MAX_ITEMS + 1 }, (_, i) => ({
      ...base,
      kind: "task" as const,
      title: `Item ${i}`,
    }));
    const parsed = followupPlanSchema.safeParse({ items, summary: "x" });
    assert.equal(parsed.success, false);
  });

  it("rejects a calendar date that is not a real date-time", () => {
    const parsed = followupPlanSchema.safeParse(
      plan([{ dueAt: "next Tuesday", kind: "calendar", title: "Call" }])
    );
    assert.equal(parsed.success, false);
  });
});

describe("planSteps", () => {
  it("turns a plain task into a task step with its owner stated", () => {
    const [step] = planSteps(
      plan([{ owner: "Derek", title: "Send the policy" }])
    );
    assert.equal(step.type, "task");
    assert.match(
      step.type === "task" ? step.description : "",
      /Owner: Derek\./
    );
  });

  it("turns a multi-day check into a mission with its goal", () => {
    const [step] = planSteps(
      plan([
        {
          details: "Confirm each part of the deal is signed off.",
          kind: "mission",
          title: "Check Calcium",
        },
      ])
    );
    assert.equal(step.type, "mission");
    assert.equal(
      step.type === "mission" ? step.goal : "",
      "Confirm each part of the deal is signed off."
    );
  });

  it("schedules a calendar event only when a date was stated", () => {
    const [dated] = planSteps(
      plan([
        { dueAt: "2026-12-14T10:00:00Z", kind: "calendar", title: "Signing" },
      ])
    );
    assert.equal(dated.type, "calendar");

    const [undated] = planSteps(plan([{ kind: "calendar", title: "Signing" }]));
    assert.equal(
      undated.type,
      "task",
      "no stated date means a task, not a guessed event"
    );
  });

  it("never turns an outside contact into a direct message or call", () => {
    const [message] = planSteps(
      plan([
        {
          channel: "message",
          contact: "Mr. Calcium",
          draft: "Hi, the policy is attached.",
          kind: "outside_contact",
          title: "Send policy",
        },
      ])
    );
    assert.equal(
      message.type,
      "approval",
      "outside contact must wait for approval"
    );

    const [call] = planSteps(
      plan([
        {
          channel: "call",
          contact: "Patient",
          kind: "outside_contact",
          title: "Medicine check",
        },
      ])
    );
    assert.equal(call.type, "approval");
    assert.equal(call.type === "approval" ? call.action : "", "place_call");
  });

  it("keeps the order of the items", () => {
    const steps = planSteps(
      plan([
        { title: "First" },
        { kind: "mission", title: "Second" },
        { title: "Third" },
      ])
    );
    assert.deepEqual(
      steps.map((step) => step.index),
      [0, 1, 2]
    );
  });

  it("runs a one-time agent action now as a quick step, not a multi-day mission", () => {
    const [step] = planSteps(
      plan([
        {
          details: "Pull the signed policy from the drive.",
          kind: "quick",
          title: "Find the policy",
        },
      ])
    );
    assert.equal(step.type, "quick");
    assert.equal(
      step.type === "quick" ? step.goal : "",
      "Pull the signed policy from the drive."
    );
  });

  it("keeps work for the owner as a task, not something the agent starts", () => {
    const [step] = planSteps(
      plan([{ kind: "task", title: "Sign the contract" }])
    );
    assert.equal(step.type, "task");
  });
});
