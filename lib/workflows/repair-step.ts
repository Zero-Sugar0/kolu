import type { ToolCallRepairFunction, ToolSet } from "ai";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";

// A durable turn runs its repairToolCall inside a step, and its options are stored as
// step arguments. A repair callback therefore has to be a step function itself. Its
// arguments are the tool call, the tools the SDK rebuilds inside the step, and the
// messages: plain data. The repair itself is the same as on the standard path.
export async function repairDurableToolCall(
  options: Parameters<ToolCallRepairFunction<ToolSet>>[0]
): Promise<Awaited<ReturnType<typeof repairInvalidToolInput>>> {
  "use step";
  return await repairInvalidToolInput(options);
}
