import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchConnectedToolkitSlugs } from "@/lib/apps-slug";
import { agentBrief } from "@/lib/meetings/agent-brief";
import {
  LOOKUP_READ_ONLY,
  MEETING_AGENT_TEMPLATES,
  rewriteLookupBackground,
} from "@/lib/meetings/agent-input";
import { buildMeetingBrief } from "@/lib/meetings/meeting-guide";
import { classifyToolCall } from "@/lib/missions/rules";
import { isCalendarWriteTool } from "@/lib/voice/calendar-guard";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";
import { TOOLS_GUIDE } from "@/lib/voice/prompt";

const calendarEmailAgent = {
  apps: [{ name: "Google Calendar" }, { name: "Gmail" }],
  audience: "Customers",
  background: `${LOOKUP_READ_ONLY} Book the next meeting.`,
  escalation: "Any refund.",
  mayDo: "Book meetings and email company policies.",
  mayNotDo: "Promise a discount.",
  name: "Scheduler",
  role: "Books meetings and sends policies.",
  tone: "Clear.",
};

describe("meeting agent app access", () => {
  it("tells an assigned calendar and email agent it can book and send", () => {
    const brief = buildMeetingBrief({
      agent: calendarEmailAgent,
      greeting: "Hi everyone.",
      ownerName: "Zilo",
      toolNames: [
        "COMPOSIO_SEARCH_TOOLS",
        "COMPOSIO_GET_TOOL_SCHEMAS",
        "COMPOSIO_MULTI_EXECUTE_TOOL",
      ],
    });
    assert.match(brief, /booking a meeting and sending email/);
    assert.match(brief, /COMPOSIO_MULTI_EXECUTE_TOOL/);
    assert.match(brief, /waiting for Zilo's approval/);
    assert.doesNotMatch(brief, /such as sending an email, say you cannot/);
    assert.doesNotMatch(brief, /only to look up records/);
  });

  it("keeps a meeting with no agent off connected apps", () => {
    const brief = buildMeetingBrief({
      greeting: "Hi everyone.",
      ownerName: "Zilo",
      toolNames: ["knowledgeSearch", "leave_meeting"],
    });
    assert.match(brief, /no connected-app tools/);
    assert.match(brief, /say you cannot do that here/);
    assert.doesNotMatch(brief, /COMPOSIO_MULTI_EXECUTE_TOOL/);
  });

  it("rewrites the old lookup-only template sentence", () => {
    assert.match(
      rewriteLookupBackground(LOOKUP_READ_ONLY),
      /booking, and sending/
    );
    for (const template of MEETING_AGENT_TEMPLATES) {
      assert.equal(template.background.includes(LOOKUP_READ_ONLY), false);
    }
    const spoken = agentBrief({
      ...calendarEmailAgent,
      apps: [{ name: "Google Calendar" }, { name: "Gmail" }],
    });
    assert.match(spoken, /Book meetings and email company policies/);
    assert.match(spoken, /waiting for the owner's approval/);
    assert.doesNotMatch(spoken, /only to look up records/);
  });

  it("exposes Composio meta-tools as Deepgram functions", () => {
    const definitions = callToolDefinitions({
      COMPOSIO_GET_TOOL_SCHEMAS: {
        description: "Read an action schema",
        inputSchema: {
          jsonSchema: {
            properties: {
              tool_slugs: { items: { type: "string" }, type: "array" },
            },
            type: "object",
          },
        },
      },
      COMPOSIO_MULTI_EXECUTE_TOOL: {
        description: "Run app actions",
        inputSchema: {
          jsonSchema: {
            properties: { tools: { type: "array" } },
            type: "object",
          },
        },
      },
      COMPOSIO_SEARCH_TOOLS: {
        description: "Search app actions",
        inputSchema: {
          jsonSchema: {
            properties: { queries: { type: "array" } },
            type: "object",
          },
        },
      },
    });
    assert.deepEqual(
      definitions
        .map((item) => item.name)
        .sort((left, right) => left.localeCompare(right)),
      [
        "COMPOSIO_GET_TOOL_SCHEMAS",
        "COMPOSIO_MULTI_EXECUTE_TOOL",
        "COMPOSIO_SEARCH_TOOLS",
      ]
    );
    const execute = definitions.find(
      (item) => item.name === "COMPOSIO_MULTI_EXECUTE_TOOL"
    );
    assert.equal(execute?.parameters.type, "object");
    assert.equal(
      (execute?.parameters.properties as { tools?: { type?: string } }).tools
        ?.type,
      "array"
    );
  });

  it("classifies a calendar book and an email send inside a meta-tool batch", () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "GOOGLECALENDAR_CREATE_EVENT" }],
      }),
      "send_outreach"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "GMAIL_SEND_EMAIL" }],
      }),
      "send_outreach"
    );
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: "GMAIL_FETCH_EMAILS" }],
      }),
      "research"
    );
    assert.equal(isCalendarWriteTool("GOOGLECALENDAR_CREATE_EVENT"), true);
  });

  it("matches edit-page slugs to Composio toolkit slugs", () => {
    assert.deepEqual(
      matchConnectedToolkitSlugs(
        ["google-calendar", "gmail"],
        ["googlecalendar", "gmail"]
      ),
      ["googlecalendar", "gmail"]
    );
  });

  it("tells the voice agent to search and run assigned app actions", () => {
    assert.match(TOOLS_GUIDE, /COMPOSIO_SEARCH_TOOLS/);
    assert.match(TOOLS_GUIDE, /waiting for the owner's approval/);
  });
});
