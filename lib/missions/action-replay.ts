import { classifyNativeTool } from "@/lib/missions/native-tool-rules";
import { isReadOnlyTool } from "@/lib/workflows/read-only-tool";

// Mission cycles memoize tool calls so a crash retry does not repeat a write.
// A read must not use that memo: the same name and arguments can return new
// content after a later write in the same cycle. notifyOwner stays memoized
// so a retried cycle does not ping the owner twice.
export function shouldReplayMissionAction(toolName: string): boolean {
  if (toolName === "notifyOwner") {
    return true;
  }
  if (classifyNativeTool(toolName) === "research") {
    return false;
  }
  return !isReadOnlyTool(toolName);
}
