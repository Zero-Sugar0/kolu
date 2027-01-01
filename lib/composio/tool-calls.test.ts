import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  actionLabel,
  composioCallsFromTool,
  toolkitForToolSlug,
  toolkitSlugFromTrigger,
} from "@/lib/composio/tool-calls";

describe("finding the app behind a tool", () => {
  it("reads the app from the front of the slug", () => {
    assert.deepEqual(toolkitForToolSlug("GMAIL_BATCH_MODIFY_MESSAGES"), {
      action: "BATCH_MODIFY_MESSAGES",
      name: "Gmail",
      slug: "gmail",
    });
  });

  it("reads a multi-word app as one app, not a shorter wrong one", () => {
    const found = toolkitForToolSlug("GOOGLESHEETS_ADD_ROW");
    assert.equal(found?.slug, "googlesheets");
    assert.equal(found?.action, "ADD_ROW");
  });

  it("returns nothing for a name that is not an app", () => {
    assert.equal(toolkitForToolSlug("FOO_BAR_BAZ"), null);
  });

  it("reads the app from a trigger slug", () => {
    assert.equal(toolkitSlugFromTrigger("GMAIL_NEW_GMAIL_MESSAGE"), "gmail");
    assert.equal(toolkitSlugFromTrigger("SLACK_RECEIVE_MESSAGE"), "slack");
  });
});

describe("the label", () => {
  it("reads an action as a sentence", () => {
    assert.equal(actionLabel("BATCH_MODIFY_MESSAGES"), "Batch modify messages");
    assert.equal(actionLabel(""), "Action");
  });
});

describe("the calls a tool stands for", () => {
  it("lists each action the multi-execute wrapper runs, with its app", () => {
    const calls = composioCallsFromTool("COMPOSIO_MULTI_EXECUTE_TOOL", {
      tools: [
        {
          account: "gmail_warp-marsh",
          arguments: { message_ids: ["1a2a"] },
          tool_slug: "GMAIL_BATCH_MODIFY_MESSAGES",
        },
        { tool_slug: "GOOGLESHEETS_ADD_ROW" },
      ],
    });
    assert.deepEqual(
      calls.map((call) => [call.toolkitSlug, call.label, call.toolSlug]),
      [
        ["gmail", "Batch modify messages", "GMAIL_BATCH_MODIFY_MESSAGES"],
        ["googlesheets", "Add row", "GOOGLESHEETS_ADD_ROW"],
      ]
    );
    assert.equal(calls[0].toolkitName, "Gmail");
  });

  it("keeps an action from an app outside the list, with no logo", () => {
    const calls = composioCallsFromTool("COMPOSIO_MULTI_EXECUTE_TOOL", {
      tools: [{ tool_slug: "ZZZ_DO_THING" }],
    });
    assert.equal(calls[0].toolkitSlug, null);
    assert.equal(calls[0].label, "Zzz do thing");
  });

  it("reads a direct call to an app's action as one call", () => {
    const calls = composioCallsFromTool("GMAIL_SEND_EMAIL", { to: "a@b.co" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].toolkitSlug, "gmail");
  });

  it("returns nothing for a tool that is not a Composio call, or a malformed wrapper", () => {
    assert.deepEqual(
      composioCallsFromTool("sandboxRun", { command: "ls" }),
      []
    );
    assert.deepEqual(
      composioCallsFromTool("COMPOSIO_MULTI_EXECUTE_TOOL", {}),
      []
    );
    assert.deepEqual(
      composioCallsFromTool("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "bad slug!" }],
      }),
      []
    );
  });
});
