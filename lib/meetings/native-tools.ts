import type { ToolSet } from "ai";
import { createBusinessTools } from "@/lib/ai/tools/business";
import { calculateTool } from "@/lib/ai/tools/calculate";
import { createMemoryFileTools } from "@/lib/ai/tools/memory-files";
import { createOwnerNotifyTools } from "@/lib/ai/tools/owner-notify";
import { createTimerTools } from "@/lib/ai/tools/timers";

// Native tools the in-meeting agent can call, scoped to the owner. Timers are
// created without a web chatId: when they fire, delivery uses the owner's
// linked channel, or their latest chat if no channel is linked.
export const MEETING_NATIVE_TOOL_NAMES = [
  "calculate",
  "dateMath",
  "getTime",
  "listMemory",
  "listMemoryFiles",
  "listTasks",
  "notifyOwner",
  "readMemoryFile",
  "searchMemoryFiles",
  "timerList",
  "timerSet",
  "updateTask",
  "editMemoryFile",
  "writeMemoryFile",
] as const;

function withDescription<T extends ToolSet[string]>(
  definition: T,
  description: string
): T {
  return { ...definition, description };
}

export function createMeetingNativeTools(
  userId: string,
  userTimeZone?: string
): ToolSet {
  const timers = createTimerTools(userId, undefined, userTimeZone);
  const business = createBusinessTools(userId, userTimeZone);
  const memory = createMemoryFileTools(userId);
  const notify = createOwnerNotifyTools(userId);

  return {
    calculate: calculateTool,
    dateMath: business.dateMath,
    editMemoryFile: memory.editMemoryFile,
    getTime: business.getTime,
    listMemory: business.listMemory,
    listMemoryFiles: memory.listMemoryFiles,
    listTasks: business.listTasks,
    notifyOwner: withDescription(
      notify.notifyOwner,
      "Quietly message the owner now. Use it for a problem, a decision they must make, or a result they need during this meeting. The people in the meeting do not hear this. It goes to the owner's linked channel, or to their latest chat. Use it sparingly; there is a limit per hour."
    ),
    readMemoryFile: memory.readMemoryFile,
    searchMemoryFiles: memory.searchMemoryFiles,
    timerList: timers.timerList,
    timerSet: withDescription(
      timers.timerSet,
      "Set a one-time reminder or a later check for the owner. This meeting has no web chat, so when the timer fires the result goes to the owner's linked channel, or to their latest chat if no channel is linked. Use kind reminder for a plain reminder. delaySeconds is how long to wait, for example 300 for five minutes."
    ),
    updateTask: business.updateTask,
    writeMemoryFile: memory.writeMemoryFile,
  };
}
