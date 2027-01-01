import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findingsFromPlanStep } from "@/lib/agent-runs/app-sweep-generic";
import {
  heuristicPlan,
  planIsFresh,
  validatePlan,
} from "@/lib/agent-runs/app-sweep-plan";
import {
  classifyToolkit,
  playbookFor,
} from "@/lib/agent-runs/app-sweep-playbooks";

const tools = [
  {
    description: "List envelopes waiting for signature",
    hintsReadOnly: true,
    inputParameters: {
      properties: { limit: { type: "integer" }, status: { type: "string" } },
    },
    name: "List envelopes",
    slug: "DOCUSIGN_LIST_ENVELOPES",
  },
  {
    description: "Send an envelope",
    hintsReadOnly: false,
    inputParameters: { properties: { envelopeId: { type: "string" } } },
    name: "Send envelope",
    slug: "DOCUSIGN_SEND_ENVELOPE",
  },
];

describe("sweep plan validation", () => {
  it("rejects write tools and unknown arguments", () => {
    const write = validatePlan(
      {
        category: "esignature",
        steps: [{ args: {}, tool: "DOCUSIGN_SEND_ENVELOPE" }],
        toolkit: "docusign",
      },
      tools
    );
    assert.equal(write.ok, false);
    const badArg = validatePlan(
      {
        category: "esignature",
        steps: [
          {
            args: { nope: true },
            tool: "DOCUSIGN_LIST_ENVELOPES",
          },
        ],
        toolkit: "docusign",
      },
      tools
    );
    assert.equal(badArg.ok, false);
  });

  it("builds a heuristic plan from read tools when metadata is missing", () => {
    const plan = heuristicPlan({
      toolkit: "docusign",
      tools,
    });
    assert.equal(plan.category, "esignature");
    assert.equal(plan.steps[0]?.tool, "DOCUSIGN_LIST_ENVELOPES");
    assert.equal(validatePlan(plan, tools).ok, true);
  });

  it("classifies Stripe, Pipedrive and unknown apps", () => {
    assert.equal(classifyToolkit({ slug: "stripe" }), "payments");
    assert.equal(
      classifyToolkit({ categories: ["CRM"], slug: "pipedrive" }),
      "crm"
    );
    assert.equal(classifyToolkit({ slug: "unknownapp" }), "other");
    assert.match(playbookFor("esignature").proposedAction.summary, /Remind/);
  });

  it("reuses a fresh cached plan and refreshes when the tool list changes", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    assert.equal(
      planIsFresh({
        failCount: 0,
        generatedAt: now,
        lastFailedAt: null,
        now,
        storedHash: "A,B",
        toolListHash: "A,B",
      }),
      true
    );
    assert.equal(
      planIsFresh({
        failCount: 0,
        generatedAt: now,
        lastFailedAt: null,
        now,
        storedHash: "A,B",
        toolListHash: "A,B,C",
      }),
      false
    );
  });
});

describe("generic execution", () => {
  it("turns DocuSign, Stripe and Pipedrive style rows into findings", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const step = {
      args: {},
      interpret: {
        dateFields: ["updatedAt", "dueDate"],
        idFields: ["id"],
        kind: "waiting",
        statusFields: ["status"],
        titleFields: ["title", "name"],
        waitingStatuses: ["sent", "open", "failed", "pending"],
      },
      proposedAction: { action: "draft", summary: "Review" },
      tool: "LIST",
    };
    const docusign = findingsFromPlanStep({
      category: "esignature",
      now,
      result: {
        data: {
          items: [
            { id: "e1", status: "sent", title: "MSA", updatedAt: "2026-12-01" },
          ],
        },
      },
      step,
      toolkit: "docusign",
    });
    const stripe = findingsFromPlanStep({
      category: "payments",
      now,
      result: {
        data: [{ id: "re_1", name: "Refund", status: "failed" }],
      },
      step,
      toolkit: "stripe",
    });
    const pipedrive = findingsFromPlanStep({
      category: "crm",
      now,
      result: {
        data: {
          items: [
            {
              id: "d1",
              name: "Acme renewal",
              status: "open",
              updatedAt: "2026-11-01",
            },
          ],
        },
      },
      step,
      toolkit: "pipedrive",
    });
    assert.equal(docusign[0]?.subject, "app:docusign:overdue:e1");
    assert.equal(stripe[0]?.subject, "app:stripe:waiting:re_1");
    assert.equal(pipedrive[0]?.subject.startsWith("app:pipedrive:"), true);
  });
});
