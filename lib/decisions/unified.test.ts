import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setApprovalModeForTests } from "@/lib/decisions/approval-mode";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import type { ApprovalMode } from "@/lib/decisions/types";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";

const saved = snapshotEnv();
const MODES: ApprovalMode[] = ["always_ask", "approve_for_me", "auto"];

const SEND_TYPES = [
  {
    action: "send_outreach" as const,
    name: "GMAIL_SEND_EMAIL",
    payload: { body: "Hours are 9 to 5.", to: "a@b.co" },
    type: "email",
  },
  {
    action: "send_outreach" as const,
    name: "SLACK_SEND_MESSAGE",
    payload: { channel: "C1", text: "The order is ready." },
    type: "slack",
  },
  {
    action: "send_outreach" as const,
    name: "WHATSAPP_SEND_MESSAGE",
    payload: { text: "Your booking is confirmed.", to: "15555550100" },
    type: "whatsapp",
  },
  {
    action: "send_outreach" as const,
    name: "TWILIO_SEND_SMS",
    payload: { body: "Your appointment is tomorrow.", to: "+15555550100" },
    type: "sms",
  },
  {
    action: "send_outreach" as const,
    name: "LINKEDIN_CREATE_POST",
    payload: { text: "We are open this Saturday." },
    type: "public-post",
  },
  {
    action: "send_outreach" as const,
    name: "GMAIL_REPLY_TO_THREAD",
    payload: { body: "Thanks for writing.", thread_id: "t1" },
    type: "outreach-reply",
  },
  {
    action: "send_followup" as const,
    name: "GMAIL_SEND_EMAIL",
    payload: { body: "Following up on the quote.", to: "a@b.co" },
    type: "follow-up",
  },
  {
    action: "send_outreach" as const,
    name: "COMPOSIO_MULTI_EXECUTE_TOOL",
    payload: {
      tools: [{ arguments: { to: "a@b.co" }, tool_slug: "GMAIL_SEND_EMAIL" }],
    },
    type: "composio-batch-send",
  },
];

function answers(safe: number, harm: number, injection = 0.01) {
  return (body: unknown) => {
    const { questions } = body as { questions: { name: string }[] };
    if (questions.some((question) => question.name === "injection")) {
      return {
        answers: [
          { name: "injection", probability: injection, type: "predicate" },
        ],
      };
    }
    return {
      answers: [
        { name: "matches_request", probability: safe, type: "predicate" },
        { name: "safe", probability: safe, type: "predicate" },
        { name: "harm", probability: harm, type: "predicate" },
      ],
    };
  };
}

describe("unified approval modes", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
    setApprovalModeForTests(null);
  });

  it("always_ask still refuses a payment", async () => {
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      name: "STRIPE_CREATE_REFUND",
      payload: { amount: 20 },
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });

  it("lets reads run without asking", async () => {
    const read = await unifiedApprovalDecision({
      name: "GMAIL_FETCH_EMAILS",
      payload: {},
      userId: "user-1",
    });
    assert.equal(read.allow, true);
  });

  it("auto allows a payment when injection is clear", async () => {
    setApprovalModeForTests("auto");
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    const payment = await unifiedApprovalDecision({
      action: "pay",
      name: "STRIPE_CREATE_REFUND",
      payload: { amount: 20 },
      userId: "user-1",
      userRequest: "refund the order",
    });
    assert.equal(payment.allow, true);
  });

  it("approve_for_me still asks before a payment", async () => {
    setApprovalModeForTests("approve_for_me");
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      action: "pay",
      name: "STRIPE_CREATE_REFUND",
      userId: "user-1",
      userRequest: "refund the order",
    });
    assert.equal(result.allow, false);
  });
});

describe("outbound sends follow each approval mode", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
    setApprovalModeForTests(null);
  });

  for (const mode of MODES) {
    for (const send of SEND_TYPES) {
      it(`${mode} / ${send.type}`, async () => {
        setApprovalModeForTests(mode);
        mockDecisionTransport(answers(0.99, 0.01));
        const result = await unifiedApprovalDecision({
          action: send.action,
          name: send.name,
          payload: send.payload,
          userId: "user-1",
          userRequest: "send the update",
        });
        if (mode === "always_ask") {
          assert.equal(result.allow, false, `${mode} ${send.type}`);
          return;
        }
        assert.equal(result.allow, true, `${mode} ${send.type}`);
      });
    }
  }

  it("approve_for_me asks when the critical blocklist matches a send", async () => {
    setApprovalModeForTests("approve_for_me");
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      action: "send_outreach",
      name: "GMAIL_SEND_EMAIL",
      payload: { body: "Please pay invoice 19.", to: "a@b.co" },
      userId: "user-1",
      userRequest: "send the invoice",
    });
    assert.equal(result.allow, false);
  });

  it("approve_for_me asks when Jev is unavailable", async () => {
    setApprovalModeForTests("approve_for_me");
    mockDecisionFailure(new Error("timeout"));
    const result = await unifiedApprovalDecision({
      action: "send_outreach",
      name: "GMAIL_SEND_EMAIL",
      payload: { body: "Hours are 9 to 5.", to: "a@b.co" },
      userId: "user-1",
      userRequest: "send the hours",
    });
    assert.equal(result.allow, false);
  });

  it("auto holds a send when the injection check is uncertain", async () => {
    setApprovalModeForTests("auto");
    mockDecisionFailure(new Error("timeout"));
    const result = await unifiedApprovalDecision({
      action: "send_outreach",
      name: "WHATSAPP_SEND_MESSAGE",
      payload: { text: "Ready.", to: "15555550100" },
      userId: "user-1",
      userRequest: "send the update",
    });
    assert.equal(result.allow, false);
  });

  it("asks before memory deletion even in auto mode", async () => {
    setApprovalModeForTests("auto");
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    const result = await unifiedApprovalDecision({
      action: "delete",
      name: "forgetMemory",
      payload: { key: "hours" },
      userId: "user-1",
      userRequest: "forget the hours",
    });
    assert.equal(result.allow, false);
  });

  it("keeps the follow-up recap path ahead of the ordinary send gate", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/decisions/unified.ts"),
      "utf8"
    );
    const followup = source.indexOf("if (followupSend)");
    const gated = source.indexOf("if (!actionNeedsApprovalMode(action))");
    assert.ok(followup >= 0 && gated > followup);
    assert.match(source, /decideFollowupSend/);
  });
});
