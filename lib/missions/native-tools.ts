import "server-only";

import type { ToolSet } from "ai";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { createComputerTools } from "@/lib/ai/tools/computer";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createReportTools } from "@/lib/ai/tools/report";
import { createSandboxTools } from "@/lib/ai/tools/sandbox";

// The owner's own tools, for a mission cycle: memory files, the business plan and
// tasks, reports, the sandbox and the computer. Timers, meetings, voice, purchases
// and the browser are not here: a mission schedules itself, and purchases wait
// for the owner in chat.
export function nativeMissionTools(userId: string, timeZone: string): ToolSet {
  return {
    ...createBusinessTools(userId, timeZone),
    ...createComputerTools(userId),
    ...createMemoryFileTools(userId),
    ...createReportTools(userId),
    ...createSandboxTools(userId),
  } as ToolSet;
}
