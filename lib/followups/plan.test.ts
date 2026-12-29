import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dedupePlanAgainstTasks,
  FOLLOWUP_MAX_ITEMS,
  type FollowupPlan,
  followupPlanSchema,
  planLooksPrivate,
  planSteps,
  stripPrivateInstructions,
  titlesMatch,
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
    commitments: [],
    decisions: [],
    items: items.map((item) => ({
      ...base,
      kind: "task",
      title: "x",
      ...item,
    })),
    outcome: { evidence: "", openQuestions: [], result: "unknown" },
    recap: null,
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
  it("writes the stated owner onto the task step", () => {
    const [step] = planSteps(
      plan([{ owner: "Derek", title: "Send the policy" }])
    );
    assert.equal(step.type, "task");
    assert.equal(step.type === "task" ? step.assignee : null, "Derek");
  });

  it("groups multi-day checks into one tracking mission", () => {
    const steps = planSteps(
      plan([
        {
          details: "Confirm each part of the deal is signed off.",
          kind: "mission",
          title: "Check Calcium",
        },
        {
          details: "Chase the second signature.",
          kind: "mission",
          title: "Check second signer",
        },
      ])
    );
    assert.equal(steps.length, 1);
    assert.equal(steps[0]?.type, "mission");
    assert.match(
      steps[0]?.type === "mission" ? steps[0].goal : "",
      /Check Calcium/
    );
    assert.match(
      steps[0]?.type === "mission" ? steps[0].goal : "",
      /Check second signer/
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

  it("keeps owner work in order, then one grouped agent run", () => {
    const steps = planSteps(
      plan([
        { title: "First" },
        { kind: "quick", title: "Look up the file" },
        { title: "Third" },
      ])
    );
    assert.deepEqual(
      steps.map((step) => step.type),
      ["task", "task", "quick"]
    );
  });

  it("groups one-time agent actions into one quick run", () => {
    const steps = planSteps(
      plan([
        {
          details: "Pull the signed policy from the drive.",
          kind: "quick",
          title: "Find the policy",
        },
        {
          details: "Draft the cover note.",
          kind: "quick",
          title: "Draft the note",
        },
      ]),
      { purpose: "Renewal", sourceKey: "meeting:abc" }
    );
    assert.equal(steps.length, 1);
    assert.equal(steps[0]?.type, "quick");
    const goal = steps[0]?.type === "quick" ? steps[0].goal : "";
    assert.match(goal, /Find the policy/);
    assert.match(goal, /Draft the note/);
    assert.match(goal, /meeting:abc/);
    assert.match(goal, /Renewal/);
  });

  it("keeps work for the owner as a task, not something the agent starts", () => {
    const [step] = planSteps(
      plan([{ kind: "task", title: "Sign the contract" }])
    );
    assert.equal(step.type, "task");
  });
});

describe("dedupePlanAgainstTasks", () => {
  it("drops items that match a task created during the interaction", () => {
    const next = dedupePlanAgainstTasks(
      plan([{ title: "Send the policy" }, { title: "Book the room" }]),
      ["Send the policy"]
    );
    assert.deepEqual(
      next.items.map((item) => item.title),
      ["Book the room"]
    );
  });

  it("matches callback titles with normalized wording", () => {
    assert.equal(titlesMatch("Call back Pat", "call back pat."), true);
    const next = dedupePlanAgainstTasks(plan([{ title: "Call back Pat" }]), [
      "Call back Pat",
    ]);
    assert.equal(next.items.length, 0);
  });

  it("does not treat a short title as a match for a longer unrelated title", () => {
    assert.equal(titlesMatch("Call", "Call back Pat"), false);
    assert.equal(titlesMatch("Send", "Send the policy"), false);
    const next = dedupePlanAgainstTasks(
      plan([{ title: "Call back Pat" }, { title: "Send the policy" }]),
      ["Call", "Send"]
    );
    assert.deepEqual(
      next.items.map((item) => item.title),
      ["Call back Pat", "Send the policy"]
    );
  });
});

describe("stripPrivateInstructions", () => {
  it("removes private instructions from the summary and drafts", () => {
    const next = stripPrivateInstructions(
      plan([
        {
          draft: "Please mention the secret budget of 12.",
          kind: "outside_contact",
          title: "Write to Pat",
        },
      ]),
      "secret budget of 12"
    );
    assert.equal(next.items[0]?.draft?.includes("secret budget of 12"), false);
  });

  it("scrubs near-copies from decisions, commitments and outcome evidence", () => {
    const next = stripPrivateInstructions(
      {
        ...plan([{ title: "Write to Pat" }]),
        commitments: [
          {
            assignee: null,
            assigneeType: "owner",
            description: "Keep the SECRET   BUDGET of 12 quiet",
            dueAt: null,
            evidenceQuote: "secret budget of 12",
            priority: "medium",
          },
        ],
        decisions: ["Do not mention the secret budget of 12"],
        outcome: {
          evidence: "They asked about the secret budget of 12.",
          openQuestions: [],
          result: "unknown",
        },
      },
      "Secret budget of 12"
    );
    assert.equal(planLooksPrivate(next, "Secret budget of 12"), false);
    assert.equal(
      next.outcome.evidence.toLowerCase().includes("secret budget of 12"),
      false
    );
  });

  it("scrubs private instructions from the participant recap", () => {
    const next = stripPrivateInstructions(
      {
        ...plan([{ title: "Write to Pat" }]),
        recap: {
          body: "We agreed the next step. Do not mention the secret budget of 12.",
          subject: "Follow-up",
        },
      },
      "secret budget of 12"
    );
    assert.equal(
      next.recap?.body.toLowerCase().includes("secret budget of 12"),
      false
    );
  });
});
