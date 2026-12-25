import { z } from "zod";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import {
  getInstalledRecipe,
  listRecipeRuns,
  setInstalledRecipeStatus,
} from "@/lib/recipes/engine-store";

const patchSchema = z.object({
  status: z.enum(["enabled", "paused"]),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const { id } = await params;
  const installed = await getInstalledRecipe(gate.actor.userId, id);
  if (!installed) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({
    installed,
    runs: await listRecipeRuns(gate.actor.userId, id),
  });
}

export async function PATCH(
  request: Request,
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
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid status" }, { status: 400 });
  }
  const installed = await setInstalledRecipeStatus(
    gate.actor.userId,
    id,
    parsed.data.status
  );
  if (!installed) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ installed });
}
