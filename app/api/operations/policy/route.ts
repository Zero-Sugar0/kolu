import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import { loadBusinessPolicy, saveBusinessPolicy } from "@/lib/policy/store";

export async function GET() {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  return Response.json({ policy: await loadBusinessPolicy(gate.actor.userId) });
}

export async function POST(request: Request) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const forbidden = requireOperationsManager(gate.actor);
  if (forbidden) {
    return forbidden;
  }
  const policy = await saveBusinessPolicy(
    gate.actor.userId,
    await request.json().catch(() => ({}))
  );
  return Response.json({ policy });
}
