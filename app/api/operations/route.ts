import { requireOperationsActor } from "@/lib/operations/access";
import { loadOperationsConsole } from "@/lib/operations/summary";

export async function GET() {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  return Response.json(await loadOperationsConsole(gate.actor.userId));
}
