import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { isApprovalExpired, toolApprovalRules } from "@/lib/ai/tool-approvals";
import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import { setApprovalModeForTests } from "@/lib/decisions/approval-mode";
import { decideChatToolApproval } from "@/lib/decisions/chat-approval";
import {
  enableDecisions,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { classifyBackgroundTool } from "@/lib/policy/classify";

describe("toolApprovalRules", () => {
  it("makes every outbound call wait for the owner, whatever the input", () => {
    const rule = toolApprovalRules.callPlace;
    assert.ok(rule, "callPlace must have an approval rule");
    assert.equal(rule({ to: "+233200000000" }), "user-approval");
    assert.equal(rule({ agentId: "x", to: "+15555550100" }), "user-approval");
  });

  it("keeps the browser purchase rules", () => {
    for (const name of Object.keys(chuskyApprovalRules)) {
      assert.ok(name in toolApprovalRules, `${name} is still covered`);
    }
    assert.equal(toolApprovalRules.chusky_pay_arm?.({}), "user-approval");
  });

  it("leaves browsing that needs no approval running", () => {
    const rule = toolApprovalRules.chusky_buy;
    assert.equal(rule?.({ confirm: false }), "approved");
  });

  it("does not add a chat approval wait for session-state browser tools", () => {
    for (const name of [
      "chusky_evaluate",
      "chusky_import_cookies",
      "chusky_init_script",
      "chusky_export_storage_state",
      "chusky_import_local_storage",
    ]) {
      assert.equal(name in toolApprovalRules, false, name);
    }
  });
});

// The chat route and the durable chat workflow must both use the approval map that
// includes callPlace. Without this, a merge can quietly drop the call approval.
describe("approval wiring", () => {
  for (const file of [
    "app/(chat)/api/chat/route.ts",
    "lib/workflows/chat-turn.ts",
  ]) {
    it(`${file} uses toolApprovalRules`, () => {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      assert.match(
        source,
        /toolApproval:\s*(toolApprovalRules|toolApprovalRulesFor|durableToolApprovalRules)/
      );
      assert.doesNotMatch(source, /toolApproval:\s*chuskyApprovalRules/);
    });
  }
});

describe("read-only chat tools never ask in always_ask", () => {
  const saved = snapshotEnv();

  it("classifies skill, display, and inspection tools as research", () => {
    for (const name of [
      "load_skill",
      "find_skill",
      "list_skills",
      "read_skill_resource",
      "calculate",
      "askQuestionnaire",
      "renderChart",
      "renderDiagram",
      "showPage",
      "showDashboard",
      "autopilotStatus",
      "forgeCapabilities",
      "forgeResources",
      "COMPOSIO_SESSION_STATUS",
      "COMPOSIO_SEARCH_TOOLS",
      "COMPOSIO_GET_TOOL_SCHEMAS",
    ]) {
      assert.equal(classifyBackgroundTool(name, {}), "research", name);
    }
    assert.equal(
      classifyBackgroundTool("GMAIL_SEND_EMAIL", { to: "a@b.co" }),
      "send_outreach"
    );
    assert.equal(classifyBackgroundTool("callPlace", {}), "place_call");
  });

  it("does not ask for those tools when the owner always asks", async () => {
    enableDecisions();
    setApprovalModeForTests("always_ask");
    try {
      const decisions = await Promise.all(
        [
          "load_skill",
          "COMPOSIO_SEARCH_TOOLS",
          "calculate",
          "askQuestionnaire",
          "renderChart",
          "showPage",
          "forgeCapabilities",
        ].map(async (toolName) => ({
          decision: await decideChatToolApproval({
            payload: {},
            toolName,
            userId: "user-1",
          }),
          toolName,
        }))
      );
      for (const { decision, toolName } of decisions) {
        assert.equal(decision, "approved", toolName);
      }
      assert.equal(
        await decideChatToolApproval({
          payload: { to: "a@b.co" },
          toolName: "GMAIL_SEND_EMAIL",
          userId: "user-1",
        }),
        "user-approval"
      );
      assert.equal(
        await decideChatToolApproval({
          payload: { name: "hours.pdf" },
          toolName: "sendFile",
          userId: "user-1",
        }),
        "approved"
      );
      assert.equal(
        await decideChatToolApproval({
          payload: { subject: "Hours" },
          toolName: "GMAIL_CREATE_EMAIL_DRAFT",
          userId: "user-1",
        }),
        "approved"
      );
      assert.equal(
        await decideChatToolApproval({
          payload: { amount: 20 },
          toolName: "STRIPE_CREATE_REFUND",
          userId: "user-1",
        }),
        "user-approval"
      );
    } finally {
      restoreEnv(saved);
      setApprovalModeForTests(null);
    }
  });
});

describe("isApprovalExpired", () => {
  const asked = new Date("2026-12-24T00:00:00Z");
  const minutes = (n: number) => asked.getTime() + n * 60 * 1000;

  it("accepts a call approval given within 30 minutes", () => {
    assert.equal(isApprovalExpired("callPlace", asked, minutes(29)), false);
    assert.equal(isApprovalExpired("callPlace", asked, minutes(30)), false);
  });

  it("refuses a call approval given after 30 minutes", () => {
    assert.equal(isApprovalExpired("callPlace", asked, minutes(31)), true);
  });

  it("does not expire tools without a window", () => {
    assert.equal(isApprovalExpired("chuskyPay", asked, minutes(10_000)), false);
  });
});
