import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  autonomyFor,
  canTransition,
  classifyToolCall,
  classifyToolName,
  DEFAULT_MISSION_RULES,
  isQuietHour,
  missionActionMayRun,
  missionApprovalsToken,
  missionApprovalToken,
  missionSignalToken,
  parseMissionRules,
  quietMinutesRemaining,
} from "./rules";

describe("parseMissionRules", () => {
  it("returns defaults for empty input", () => {
    assert.deepEqual(parseMissionRules(undefined), DEFAULT_MISSION_RULES);
  });

  it("clamps numbers into range", () => {
    const rules = parseMissionRules({
      cycleEveryMinutes: 0,
      maxCycles: 99_999,
    });
    assert.equal(rules.cycleEveryMinutes, 1);
    assert.equal(rules.maxCycles, 200);
  });

  it("drops unknown actions and never-class actions from autoApprove", () => {
    const rules = parseMissionRules({
      autoApprove: ["send_outreach", "pay", "nonsense", "send_outreach"],
    });
    assert.deepEqual(rules.autoApprove, []);
  });

  it("keeps quiet hours only when complete", () => {
    assert.equal(
      parseMissionRules({ quietHours: { startHour: 1 } }).quietHours,
      null
    );
    assert.deepEqual(
      parseMissionRules({
        quietHours: { endHour: 7, startHour: 21, timeZone: "Asia/Singapore" },
      }).quietHours,
      { endHour: 7, startHour: 21, timeZone: "Asia/Singapore" }
    );
  });
});

describe("autonomyFor", () => {
  it("lets research and outreach run alone", () => {
    assert.equal(autonomyFor("research", { autoApprove: [] }), "auto");
    assert.equal(autonomyFor("send_outreach", { autoApprove: [] }), "auto");
  });

  it("keeps ordinary writes automatic even without an auto-approve list", () => {
    assert.equal(
      autonomyFor("send_followup", { autoApprove: ["send_followup"] }),
      "auto"
    );
  });

  it("lets the approval-mode decision run a follow-up send", () => {
    assert.equal(
      missionActionMayRun({
        action: "send_followup",
        autonomy: "auto",
        holdExternalSends: true,
        unifiedAllow: true,
      }),
      true
    );
    assert.equal(
      missionActionMayRun({
        action: "send_followup",
        autonomy: "confirm",
        holdExternalSends: true,
        unifiedAllow: null,
      }),
      false
    );
    assert.equal(
      missionActionMayRun({
        action: "research",
        autonomy: "auto",
        holdExternalSends: true,
        unifiedAllow: true,
      }),
      true
    );
  });

  it("holds outside messages when the mission came from a meeting or call", () => {
    assert.equal(
      autonomyFor("send_followup", {
        autoApprove: [],
        holdExternalSends: true,
      }),
      "confirm"
    );
    assert.equal(
      autonomyFor("send_outreach", {
        autoApprove: [],
        holdExternalSends: true,
      }),
      "confirm"
    );
  });

  it("always asks for payments and deletions, even when allowed", () => {
    assert.equal(
      autonomyFor("pay", { autoApprove: ["pay" as never] }),
      "confirm"
    );
    assert.equal(autonomyFor("delete", { autoApprove: [] }), "confirm");
  });
});

describe("canTransition", () => {
  it("never leaves a terminal state", () => {
    assert.equal(canTransition("stopped", "active"), false);
    assert.equal(canTransition("completed", "waiting"), false);
  });

  it("allows moves between live states", () => {
    assert.equal(canTransition("active", "waiting"), true);
    assert.equal(canTransition("paused", "active"), true);
  });
});

describe("isQuietHour", () => {
  const overnight = { endHour: 7, startHour: 21, timeZone: "UTC" };

  it("handles ranges that wrap past midnight", () => {
    assert.equal(isQuietHour(23, overnight), true);
    assert.equal(isQuietHour(3, overnight), true);
    assert.equal(isQuietHour(12, overnight), false);
  });

  it("is off when no quiet hours are set", () => {
    assert.equal(isQuietHour(3, null), false);
  });
});

describe("classifyToolName", () => {
  it("treats reads as research, sends as outreach, payments and deletions as confirm", () => {
    assert.equal(classifyToolName("GMAIL_FETCH_EMAILS"), "research");
    assert.equal(classifyToolName("GMAIL_SEND_EMAIL"), "send_outreach");
    assert.equal(classifyToolName("GMAIL_CREATE_EMAIL_DRAFT"), "draft");
    assert.equal(classifyToolName("GMAIL_UPDATE_EMAIL_DRAFT"), "draft");
    assert.equal(classifyToolName("OUTLOOK_CREATE_EMAIL_DRAFT"), "draft");
    assert.equal(classifyToolName("GMAIL_SEND_DRAFT"), "send_outreach");
    assert.equal(classifyToolName("GMAIL_GET_MESSAGE"), "research");
    assert.equal(classifyToolName("OUTLOOK_GET_MESSAGE"), "research");
    assert.equal(classifyToolName("SLACK_GET_MESSAGE"), "research");
    assert.equal(classifyToolName("GMAIL_FORWARD_EMAIL"), "send_outreach");
    assert.equal(classifyToolName("GMAIL_ADD_LABEL_TO_EMAIL"), "draft");
    assert.equal(classifyToolName("STRIPE_CREATE_PAYMENT"), "pay");
    assert.equal(classifyToolName("GMAIL_DELETE_EMAIL"), "delete");
  });

  it("labels production tool names by the action they perform", () => {
    assert.equal(classifyToolName("GMAIL_REPLY_TO_THREAD"), "send_outreach");
    assert.equal(classifyToolName("COMPOSIO_REMOTE_WORKBENCH"), "draft");
    assert.equal(classifyToolName("COMPOSIO_MULTI_EXECUTE_TOOL"), "draft");
    assert.equal(classifyToolName("PAYLOAD_INSPECT"), "draft");
    assert.equal(classifyToolName("BUYER_LIST"), "research");
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [
          {
            arguments: {
              message_body: "Please pay invoice 12.",
              recipient_email: "buyer@example.com",
            },
            tool_slug: "GMAIL_REPLY_TO_THREAD",
          },
        ],
      }),
      "send_outreach"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "GMAIL_REPLY_TO_THREAD" }],
      }),
      "send_outreach"
    );
  });

  it("does not treat a reply body or a recipient as a payment", () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        payload: {
          arguments: { message_body: "Please pay the buyer tomorrow." },
          tool_slug: "GMAIL_REPLY_TO_THREAD",
        },
      }),
      "send_outreach"
    );
  });

  it("treats unknown writes as drafts that run without asking", () => {
    assert.equal(classifyToolName("NOTION_UPDATE_PAGE"), "draft");
    assert.equal(autonomyFor("draft", parseMissionRules({})), "auto");
  });

  it("judges a batch call by the tools it runs", () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE", {
        tools: [{ tool_slug: "GMAIL_DELETE_EMAIL" }],
      }),
      "delete"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE", {
        tools: [{ tool_slug: "GMAIL_FETCH_EMAILS" }],
      }),
      "research"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [
          { tool_slug: "NOTION_FETCH_PAGE" },
          { tool_slug: "LINEAR_LIST_ISSUES" },
        ],
      }),
      "research"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [
          { tool_slug: "GMAIL_FETCH_EMAILS" },
          { tool_slug: "GMAIL_SEND_EMAIL" },
        ],
      }),
      "send_outreach"
    );
  });

  it("lets a batch of sends run, and still catches a payment inside a batch", () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "GMAIL_SEND_EMAIL" }],
      }),
      "send_outreach"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [
          { tool_slug: "GMAIL_SEND_EMAIL" },
          { tool_slug: "STRIPE_CREATE_PAYMENT" },
        ],
      }),
      "pay"
    );
  });
});

describe("quietMinutesRemaining", () => {
  const overnight = { endHour: 7, startHour: 21, timeZone: "UTC" };

  it("is 0 outside quiet hours", () => {
    assert.equal(
      quietMinutesRemaining(new Date("2026-12-05T12:00:00Z"), overnight),
      0
    );
  });

  it("counts to the morning end when it is after midnight", () => {
    assert.equal(
      quietMinutesRemaining(new Date("2026-12-05T03:30:00Z"), overnight),
      210
    );
  });

  it("counts across midnight when it is in the evening", () => {
    assert.equal(
      quietMinutesRemaining(new Date("2026-12-05T23:00:00Z"), overnight),
      480
    );
  });

  it("uses the owner's time zone, not UTC", () => {
    const quiet = { endHour: 7, startHour: 21, timeZone: "Asia/Singapore" };
    // 14:00 UTC is 22:00 in Singapore, so quiet hours are on.
    assert.equal(
      quietMinutesRemaining(new Date("2026-12-05T14:00:00Z"), quiet),
      540
    );
  });

  it("keeps quiet hours out of parse results when the zone is invalid", () => {
    assert.equal(
      parseMissionRules({
        quietHours: { endHour: 2, startHour: 1, timeZone: "Not/AZone" },
      }).quietHours,
      null
    );
  });

  it("converts a legacy hours value to minutes", () => {
    assert.equal(
      parseMissionRules({ cycleEveryHours: 2 }).cycleEveryMinutes,
      120
    );
  });
});

describe("default auto-approval", () => {
  it("runs outreach, follow-ups and bookings by default", () => {
    const rules = parseMissionRules({});
    assert.equal(autonomyFor("send_followup", rules), "auto");
    assert.equal(autonomyFor("book_meeting", rules), "auto");
    assert.equal(autonomyFor("send_outreach", rules), "auto");
  });

  it("still confirms payments when auto-approve is empty", () => {
    const rules = parseMissionRules({ autoApprove: [] });
    assert.equal(autonomyFor("send_followup", rules), "auto");
    assert.equal(autonomyFor("pay", rules), "confirm");
  });
});

describe("workflow event ids", () => {
  // QStash only accepts letters, digits, hyphens, underscores and periods.
  const valid = /^[A-Za-z0-9_.-]+$/;
  it("builds signal and approval ids QStash accepts", () => {
    const id = "cfc1f302-d829-46dc-9aa5-10c8df939c23";
    assert.match(missionSignalToken(id), valid);
    assert.match(missionApprovalToken(id), valid);
    assert.match(missionApprovalsToken(id), valid);
    assert.equal(missionSignalToken(id).includes(":"), false);
    assert.equal(missionApprovalToken(`${id}:retry`).includes(":"), false);
    assert.equal(missionApprovalsToken(id).includes(":"), false);
  });
});

describe("calls and meeting joins always wait for the owner", () => {
  it("keeps place_call and join_meeting as confirm, even when allowed", () => {
    for (const action of ["place_call", "join_meeting"] as const) {
      assert.equal(
        autonomyFor(action, { autoApprove: [action, "send_outreach"] }),
        "confirm"
      );
    }
  });
});
