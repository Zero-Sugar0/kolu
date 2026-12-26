import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import { startRecipeRun } from "@/lib/recipes/dispatch";
import {
  createRecipeRun,
  getInstalledRecipe,
} from "@/lib/recipes/engine-store";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const forbidden = requireOperationsManager(gate.actor);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const installed = await getInstalledRecipe(gate.actor.userId, id);
  if (!installed) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const { run } = await createRecipeRun({
    idempotencyKey: `manual:${installed.id}:${Date.now()}`,
    installedRecipeId: installed.id,
    userId: gate.actor.userId,
  });
  await startRecipeRun(run.id);
  return Response.json({ run }, { status: 202 });
}
