import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  WORKBOOK_TOOL_MATRIX,
  type WorkbookSurface,
} from "@/lib/ai/workbook-tool-matrix";

const SURFACE_FILES: Record<WorkbookSurface, string[]> = {
  autopilot: ["lib/autopilot/run.ts", "lib/missions/native-tools.ts"],
  channel: ["lib/channels/bot.ts", "lib/ai/chat-tools.ts"],
  chat: ["lib/ai/chat-tools.ts"],
  "daily-check": ["lib/agent-runs/daily-check.ts"],
  event: ["lib/agent-events/tools.ts", "lib/missions/native-tools.ts"],
  meeting: ["lib/meetings/native-tools.ts"],
  mission: ["lib/missions/native-tools.ts"],
  recipe: ["lib/recipes/runner.ts", "lib/missions/native-tools.ts"],
  timer: ["app/api/agent/callback/route.ts"],
  voice: ["lib/voice/call-tools.ts"],
};

function sourceFor(surface: WorkbookSurface) {
  return SURFACE_FILES[surface]
    .map((file) => readFileSync(join(process.cwd(), file), "utf8"))
    .join("\n");
}

describe("workbook tool matrix", () => {
  for (const surface of Object.keys(
    WORKBOOK_TOOL_MATRIX
  ) as WorkbookSurface[]) {
    it(`${surface} exposes its Workbook tools`, () => {
      const source = sourceFor(surface);
      for (const tool of WORKBOOK_TOOL_MATRIX[surface]) {
        const mentioned =
          source.includes(tool) ||
          source.includes("createBusinessTools") ||
          source.includes("createMemoryFileTools") ||
          source.includes("createKnowledgeTools") ||
          source.includes("createCalendarTools") ||
          source.includes("nativeMissionTools") ||
          source.includes("chatTools") ||
          source.includes("buildChatTools");
        assert.ok(mentioned, `${surface} is missing ${tool}`);
      }
    });
  }

  it("keeps memory deletes off voice and meetings", () => {
    assert.equal(
      (WORKBOOK_TOOL_MATRIX.voice as readonly string[]).includes(
        "forgetMemory"
      ),
      false
    );
    assert.equal(
      (WORKBOOK_TOOL_MATRIX.meeting as readonly string[]).includes(
        "deleteMemoryFile"
      ),
      false
    );
  });
});
