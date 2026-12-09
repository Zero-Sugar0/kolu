import { loadAgentContext } from "@/lib/ai/agent-context";
import { withStepErrors } from "@/lib/workflows/step-errors";

// Reads the shared agent context inside a durable step, so a replayed event run
// reuses the saved value instead of reading the database again.
export async function loadAgentContextStep(userId: string): Promise<string> {
  "use step";
  return await withStepErrors("loadAgentContext", () =>
    loadAgentContext(userId)
  );
}
