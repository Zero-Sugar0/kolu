import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyBackgroundTool } from "@/lib/policy/classify";
import {
  backgroundActionMayRun,
  DEFAULT_BUSINESS_POLICY,
  dailyCheckBlocks,
  evaluateBackgroundAction,
  parseBusinessPolicy,
} from "@/lib/policy/rules";

describe("classifyBackgroundTool", () => {
  it("classifies native calls, meetings, deletes and purchases", () => {
    assert.equal(classifyBackgroundTool("callPlace", {}), "place_call");
    assert.equal(classifyBackgroundTool("meetingJoin", {}), "join_meeting");
    assert.equal(classifyBackgroundTool("deleteMemoryFile", {}), "delete");
    assert.equal(
      classifyBackgroundTool("chusky_buy", { confirm: true }),
      "pay"
    );
    assert.equal(classifyBackgroundTool("chusky_pay_arm", {}), "pay");
  });

  it("classifies Composio sends, payments and deletions", () => {
    assert.equal(
      classifyBackgroundTool("GMAIL_SEND_EMAIL", { to: "a@b.co" }),
      "send_outreach"
    );
    assert.equal(classifyBackgroundTool("STRIPE_CREATE_REFUND", {}), "pay");
    assert.equal(classifyBackgroundTool("GMAIL_DELETE_THREAD", {}), "delete");
  });
});

describe("evaluateBackgroundAction", () => {
  it("always queues payments, deletions, calls and meeting joins", () => {
    for (const name of [
      "STRIPE_CREATE_REFUND",
      "GMAIL_DELETE_THREAD",
      "callPlace",
      "meetingJoin",
      "chusky_pay_confirm_order",
    ]) {
      const result = evaluateBackgroundAction({
        name,
        payload: {},
        policy: DEFAULT_BUSINESS_POLICY,
        surface: "event",
      });
      assert.equal(result.decision, "queue", name);
    }
  });

  it("asks before outreach on event and recipe surfaces by default", () => {
    const result = evaluateBackgroundAction({
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      policy: DEFAULT_BUSINESS_POLICY,
      surface: "recipe",
    });
    assert.equal(result.decision, "queue");
  });

  it("runs outreach when the workspace turns auto-approve on", () => {
    const result = evaluateBackgroundAction({
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      policy: parseBusinessPolicy({ autoApprove: ["send_outreach"] }),
      surface: "recipe",
    });
    assert.equal(result.decision, "run");
  });

  it("queues outreach when the workspace turns asking on", () => {
    const result = evaluateBackgroundAction({
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      policy: parseBusinessPolicy({ autoApprove: [] }),
      surface: "channel",
    });
    assert.equal(result.decision, "queue");
  });

  it("never lets the daily check send, call, pay or delete", () => {
    const result = evaluateBackgroundAction({
      name: "GMAIL_SEND_EMAIL",
      payload: {},
      policy: DEFAULT_BUSINESS_POLICY,
      surface: "daily-check",
    });
    assert.equal(result.decision, "queue");
    assert.equal(dailyCheckBlocks("daily-check", result.action), true);
    assert.equal(
      backgroundActionMayRun({
        dailyCheckBlocked: true,
        decisionsEnabled: true,
        held: false,
        legacyDecision: result.decision,
        legacyLifted: false,
        unifiedAllow: true,
      }),
      false
    );
  });

  it("lets auto mode run a background payment that legacy policy queues", () => {
    const result = evaluateBackgroundAction({
      name: "chusky_buy",
      payload: {},
      policy: parseBusinessPolicy({ autoApprove: ["pay"] }),
      surface: "event",
    });
    assert.equal(result.action, "pay");
    assert.equal(result.decision, "queue");
    assert.equal(
      backgroundActionMayRun({
        dailyCheckBlocked: false,
        decisionsEnabled: true,
        held: false,
        legacyDecision: result.decision,
        legacyLifted: false,
        unifiedAllow: true,
      }),
      true
    );
    assert.equal(
      backgroundActionMayRun({
        dailyCheckBlocked: false,
        decisionsEnabled: false,
        held: false,
        legacyDecision: result.decision,
        legacyLifted: false,
        unifiedAllow: true,
      }),
      false
    );
  });
});
