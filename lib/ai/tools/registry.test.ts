import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ToolSet } from "ai";
import {
  BUSINESS_TOOL_NAMES,
  createBusinessTools,
} from "@/lib/ai/tools/business";
import {
  CALENDAR_TOOL_NAMES,
  createCalendarTools,
} from "@/lib/ai/tools/calendar";
import { createForgeTools } from "@/lib/ai/tools/forge";
import { createKnowledgeTools } from "@/lib/ai/tools/knowledge";
import { createMeetingTools } from "@/lib/ai/tools/meetings";
import {
  createMemoryFileTools,
  MEMORY_FILE_TOOL_NAMES,
} from "@/lib/ai/tools/memory-files";
import { createMissionTools } from "@/lib/ai/tools/missions";
import { createActivityTools } from "@/lib/ai/tools/owner-activity";
import { createContactTools } from "@/lib/ai/tools/owner-contacts";
import { createLibraryTools } from "@/lib/ai/tools/owner-library";
import { createReachTools } from "@/lib/ai/tools/reach";
import { createSandboxTools, SANDBOX_TOOL_NAMES } from "@/lib/ai/tools/sandbox";
import { createTimerTools, TIMER_TOOL_NAMES } from "@/lib/ai/tools/timers";
import { createVoiceCallTools } from "@/lib/ai/tools/voice-calls";

const USER = "user-test";
const CHAT = "chat-test";

// Each factory builds the tools for one area. They must not touch the database
// or the network while being built, only when a tool runs.
const factories: Record<string, () => ToolSet> = {
  activity: () => createActivityTools(USER, "UTC"),
  business: () => createBusinessTools(USER, "UTC"),
  calendar: () => createCalendarTools(USER, { chatId: CHAT, timeZone: "UTC" }),
  contacts: () => createContactTools(USER, "UTC"),
  forge: () => createForgeTools({ chatId: CHAT, userId: USER }),
  knowledge: () => createKnowledgeTools(USER),
  library: () => createLibraryTools(USER),
  meetings: () => createMeetingTools(USER),
  memoryFiles: () => createMemoryFileTools(USER),
  missions: () =>
    createMissionTools(USER, { chatId: CHAT, modelId: "test-model" }),
  reach: () => createReachTools(USER),
  sandbox: () => createSandboxTools(USER),
  timers: () => createTimerTools(USER, CHAT),
  voiceCalls: () => createVoiceCallTools(USER),
};

// Modules that export their own name list. The factory must return exactly
// these names, so a renamed or dropped tool shows up here.
const declaredNames: Record<string, readonly string[]> = {
  business: BUSINESS_TOOL_NAMES,
  calendar: CALENDAR_TOOL_NAMES,
  memoryFiles: MEMORY_FILE_TOOL_NAMES,
  sandbox: SANDBOX_TOOL_NAMES,
  timers: TIMER_TOOL_NAMES,
};

describe("tool factories", () => {
  for (const [area, build] of Object.entries(factories)) {
    describe(area, () => {
      const tools = build();
      const names = Object.keys(tools);

      it("builds at least one tool", () => {
        assert.ok(names.length > 0);
      });

      it("gives every tool a real description the model can read", () => {
        for (const name of names) {
          const { description } = tools[name] as { description?: string };
          assert.ok(
            typeof description === "string" && description.trim().length >= 20,
            `${name} needs a description of at least 20 characters`
          );
        }
      });

      it("gives every tool an input schema", () => {
        for (const name of names) {
          const { inputSchema } = tools[name] as { inputSchema?: unknown };
          assert.ok(inputSchema, `${name} is missing inputSchema`);
        }
      });

      const declared = declaredNames[area];
      if (declared) {
        it("matches its declared tool names", () => {
          assert.deepEqual([...names].sort(), [...declared].sort());
        });
      }
    });
  }

  it("never uses the same tool name in two areas", () => {
    const seen = new Map<string, string>();
    for (const [area, build] of Object.entries(factories)) {
      for (const name of Object.keys(build())) {
        const previous = seen.get(name);
        assert.equal(
          previous,
          undefined,
          `${name} is in ${previous} and ${area}`
        );
        seen.set(name, area);
      }
    }
  });
});
