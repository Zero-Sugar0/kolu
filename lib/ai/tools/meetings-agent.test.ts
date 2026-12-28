import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMeetingTools } from "@/lib/ai/tools/meetings";

type ToolLike = {
  description?: string;
  inputSchema?: { safeParse: (v: unknown) => { success: boolean } };
};
const tools = createMeetingTools("user-test") as unknown as Record<
  string,
  ToolLike
>;

describe("meeting agent selection", () => {
  it("lets meetingJoin take an agent id", () => {
    const schema = tools.meetingJoin.inputSchema;
    assert.ok(schema);
    const id = "123e4567-e89b-42d3-a456-426614174000";
    assert.equal(
      schema.safeParse({
        agentId: id,
        meetingUrl: "https://meet.google.com/abc-defg-hij",
      }).success,
      true
    );
    assert.equal(
      schema.safeParse({
        agentId: "not-an-id",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
      }).success,
      false
    );
  });

  it("points meetingJoin at the agent list and says no agent means no apps", () => {
    const { description } = tools.meetingJoin;
    assert.ok(description?.includes("meetingAgentList"));
    assert.ok(description?.includes("no apps"));
  });

  it("provides a meetingAgentList tool that takes no input", () => {
    const list = tools.meetingAgentList;
    assert.ok(list, "meetingAgentList must exist");
    assert.equal(list.inputSchema?.safeParse({}).success, true);
  });

  it("lets meetingJoin take a future joinAt timestamp", () => {
    const schema = tools.meetingJoin.inputSchema;
    assert.ok(schema);
    assert.equal(
      schema.safeParse({
        joinAt: "2026-12-29T16:00:00.000Z",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
      }).success,
      true
    );
  });

  it("exposes screenshare, output media, and calendar list tools", () => {
    assert.ok(tools.meetingInspectScreen);
    assert.ok(tools.meetingShareMedia);
    assert.ok(tools.meetingCalendarList);
  });
});
