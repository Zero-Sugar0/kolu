import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { toolApprovalRules } from "@/lib/ai/tool-approvals";
import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";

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
      assert.match(source, /toolApproval:\s*toolApprovalRules/);
      assert.doesNotMatch(source, /toolApproval:\s*chuskyApprovalRules/);
    });
  }
});
