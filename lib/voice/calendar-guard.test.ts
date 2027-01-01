import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ToolSet } from "ai";
import { actionNeedsApprovalMode } from "@/lib/decisions/approval-policy";
import { classifyToolCall } from "@/lib/missions/rules";
import {
  calendarLookupCall,
  conflictsFromLookup,
  eventWindow,
  guardCalendarWrites,
  isCalendarReadTool,
  isCalendarWriteTool,
} from "@/lib/voice/calendar-guard";

describe("calendar guard", () => {
  it("recognises Google Calendar read and write tools", () => {
    assert.equal(isCalendarWriteTool("GOOGLECALENDAR_CREATE_EVENT"), true);
    assert.equal(isCalendarReadTool("GOOGLECALENDAR_FIND_EVENT"), true);
    assert.equal(isCalendarWriteTool("GMAIL_SEND_EMAIL"), false);
  });

  it("reads Google start_datetime and Outlook startDate", () => {
    assert.equal(
      eventWindow({
        end_datetime: "2026-12-26T11:00:00Z",
        start_datetime: "2026-12-26T10:00:00Z",
      }).start,
      "2026-12-26T10:00:00Z"
    );
    assert.equal(
      eventWindow({
        endDate: "2026-12-26T11:00:00Z",
        startDate: "2026-12-26T10:00:00Z",
      }).start,
      "2026-12-26T10:00:00Z"
    );
  });

  it("looks up Google events with Composio snake_case keys", () => {
    assert.deepEqual(
      calendarLookupCall("GOOGLECALENDAR_CREATE_EVENT", {
        end: "2026-12-26T11:00:00Z",
        start: "2026-12-26T10:00:00Z",
      }),
      {
        arguments: {
          calendar_id: "primary",
          time_max: "2026-12-26T11:00:00Z",
          time_min: "2026-12-26T10:00:00Z",
        },
        tool_slug: "GOOGLECALENDAR_FIND_EVENT",
      }
    );
  });

  it("finds an overlapping holiday or meeting", () => {
    const conflicts = conflictsFromLookup(
      {
        items: [
          {
            end: { date: "2026-12-27" },
            start: { date: "2026-12-26" },
            summary: "Boxing Day",
          },
        ],
      },
      "2026-12-26T10:00:00Z",
      "2026-12-26T11:00:00Z"
    );
    assert.equal(conflicts[0]?.title, "Boxing Day");
  });

  it("lets a meeting or voice agent book Google and Outlook events and send email", async () => {
    const calls: unknown[] = [];
    const tools = guardCalendarWrites({
      COMPOSIO_MULTI_EXECUTE_TOOL: {
        execute: (input: unknown) => {
          calls.push(input);
          const item = (
            input as { tools?: { tool_slug?: string; toolSlug?: string }[] }
          ).tools?.[0];
          const slug = item?.tool_slug ?? item?.toolSlug;
          if (slug === "GOOGLECALENDAR_FIND_EVENT") {
            return { items: [] };
          }
          if (slug === "OUTLOOK_GET_CALENDAR_VIEW") {
            return { value: [] };
          }
          return { booked: true, slug };
        },
      },
    } as unknown as ToolSet);
    const execute = tools.COMPOSIO_MULTI_EXECUTE_TOOL?.execute as (
      input: unknown,
      options: unknown
    ) => Promise<unknown>;

    const google = await execute(
      {
        tools: [
          {
            arguments: {
              end_datetime: "2026-12-26T11:00:00Z",
              start_datetime: "2026-12-26T10:00:00Z",
              summary: "Intro call",
            },
            tool_slug: "GOOGLECALENDAR_CREATE_EVENT",
          },
        ],
      },
      {}
    );
    const outlook = await execute(
      {
        tools: [
          {
            arguments: {
              endDate: "2026-12-26T12:00:00Z",
              startDate: "2026-12-26T11:00:00Z",
              subject: "Intro call",
            },
            toolSlug: "OUTLOOK_CALENDAR_CREATE_EVENT",
          },
        ],
      },
      {}
    );
    const mail = await execute(
      {
        tools: [
          {
            arguments: { body: "Policy", subject: "Policy", to: "a@b.co" },
            tool_slug: "GMAIL_SEND_EMAIL",
          },
        ],
      },
      {}
    );

    assert.deepEqual(google, {
      booked: true,
      slug: "GOOGLECALENDAR_CREATE_EVENT",
    });
    assert.deepEqual(outlook, {
      booked: true,
      slug: "OUTLOOK_CALENDAR_CREATE_EVENT",
    });
    assert.deepEqual(mail, { booked: true, slug: "GMAIL_SEND_EMAIL" });
    assert.equal(
      (calls[0] as { tools: { arguments: { calendar_id: string } }[] }).tools[0]
        ?.arguments.calendar_id,
      "primary"
    );

    for (const slug of [
      "GOOGLECALENDAR_CREATE_EVENT",
      "OUTLOOK_CALENDAR_CREATE_EVENT",
      "GMAIL_SEND_EMAIL",
    ]) {
      const action = classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [{ tool_slug: slug }],
      });
      assert.equal(actionNeedsApprovalMode(action), true, slug);
    }
    assert.equal(
      actionNeedsApprovalMode(
        classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
          tools: [{ tool_slug: "GMAIL_FETCH_EMAILS" }],
        })
      ),
      false
    );
  });

  it("lets an unreadable booking proceed instead of refusing it", async () => {
    const tools = guardCalendarWrites({
      COMPOSIO_MULTI_EXECUTE_TOOL: {
        execute: () => Promise.resolve({ booked: true }),
      },
    } as unknown as ToolSet);
    const execute = tools.COMPOSIO_MULTI_EXECUTE_TOOL?.execute as (
      input: unknown,
      options: unknown
    ) => Promise<unknown>;
    const result = await execute(
      {
        tools: [
          {
            arguments: { summary: "Intro call" },
            tool_slug: "GOOGLECALENDAR_CREATE_EVENT",
          },
        ],
      },
      {}
    );
    assert.deepEqual(result, { booked: true });
  });
});
