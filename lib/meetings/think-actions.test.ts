import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  actionsSummary,
  argsKey,
  findDoneAction,
  isFailedResult,
  isMutatingTool,
} from "@/lib/meetings/think-actions";

describe("isMutatingTool", () => {
  it("flags sends, creates and deletes, and not reads", () => {
    assert.equal(isMutatingTool("GMAIL_SEND_EMAIL"), true);
    assert.equal(isMutatingTool("HUBSPOT_CREATE_CONTACT"), true);
    assert.equal(isMutatingTool("create_task"), true);
    assert.equal(isMutatingTool("updateTask"), true);
    assert.equal(isMutatingTool("writeMemoryFile"), true);
    assert.equal(isMutatingTool("editMemoryFile"), true);
    assert.equal(isMutatingTool("timerSet"), true);
    assert.equal(isMutatingTool("notifyOwner"), true);
    assert.equal(isMutatingTool("share_meeting_media"), true);
    assert.equal(isMutatingTool("GMAIL_FETCH_EMAILS"), false);
    assert.equal(isMutatingTool("get_business_facts"), false);
    assert.equal(isMutatingTool("GMAIL_GET_SETTINGS"), false);
    assert.equal(isMutatingTool("listTasks"), false);
    assert.equal(isMutatingTool("timerList"), false);
    assert.equal(isMutatingTool("searchMemoryFiles"), false);
    assert.equal(isMutatingTool("getTime"), false);
    assert.equal(isMutatingTool("calculate"), false);
  });
});

describe("isFailedResult", () => {
  it("reads Composio failure shapes", () => {
    assert.equal(isFailedResult({ successful: false }), true);
    assert.equal(isFailedResult({ error: "Recipient invalid" }), true);
    assert.equal(isFailedResult({ error: null, successful: true }), false);
    assert.equal(isFailedResult({ saved: true }), false);
    assert.equal(isFailedResult("ok"), false);
  });
});

describe("findDoneAction", () => {
  const actions = [
    {
      args: argsKey({ to: "a" }),
      at: "t1",
      name: "GMAIL_SEND_EMAIL",
      ok: false,
      result: "{}",
    },
    {
      args: argsKey({ to: "a" }),
      at: "t2",
      name: "GMAIL_SEND_EMAIL",
      ok: true,
      result: "{}",
    },
  ];

  it("finds a succeeded action with the same name and arguments", () => {
    assert.equal(
      findDoneAction(actions, "GMAIL_SEND_EMAIL", argsKey({ to: "a" }))?.at,
      "t2"
    );
  });

  it("ignores different arguments and failed attempts", () => {
    assert.equal(
      findDoneAction(actions, "GMAIL_SEND_EMAIL", argsKey({ to: "b" })),
      undefined
    );
    assert.equal(
      findDoneAction(
        actions.slice(0, 1),
        "GMAIL_SEND_EMAIL",
        argsKey({ to: "a" })
      ),
      undefined
    );
  });
});

describe("actionsSummary", () => {
  it("is empty when nothing ran", () => {
    assert.equal(actionsSummary([]), "");
  });

  it("marks done and failed actions so the agent can tell them apart", () => {
    const text = actionsSummary([
      {
        args: "{}",
        at: "t1",
        name: "GMAIL_SEND_EMAIL",
        ok: true,
        result: '{"id":1}',
      },
      {
        args: "{}",
        at: "t2",
        name: "GMAIL_FETCH_EMAILS",
        ok: false,
        result: '{"error":"x"}',
      },
    ]);
    assert.match(text, /GMAIL_SEND_EMAIL\(\{\}\): done/);
    assert.match(text, /GMAIL_FETCH_EMAILS\(\{\}\): FAILED/);
    assert.match(text, /trust them over your memory/);
  });
});
