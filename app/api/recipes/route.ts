import { z } from "zod";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import { RECIPES } from "@/lib/recipes/catalog";
import {
  installRecipe,
  listInstalledRecipes,
} from "@/lib/recipes/engine-store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";

const installSchema = z.object({
  approvalPolicy: z
    .object({ autoApprove: z.array(z.string()).optional() })
    .optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  kpiTargets: z.record(z.string(), z.string()).optional(),
  recipeId: z.string().min(1).max(120),
  scheduleKind: z.string().max(40).nullable().optional(),
  triggerFilter: z.record(z.string(), z.unknown()).nullable().optional(),
  triggerSlug: z.string().max(200).nullable().optional(),
});

export async function GET() {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  return Response.json({
    catalog: RECIPES.map((recipe) => ({
      approval: recipe.approval ?? null,
      category: recipe.category,
      escalation: recipe.escalation ?? null,
      id: recipe.id,
      kpi: recipe.kpi ?? null,
      summary: recipe.summary,
      title: recipe.title,
      trigger: recipe.trigger ?? null,
    })),
    installed: await listInstalledRecipes(gate.actor.userId),
  });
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
  const parsed = installSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return Response.json({ error: "invalid recipe" }, { status: 400 });
  }
  try {
    const installed = await installRecipe({
      ...parsed.data,
      userId: gate.actor.userId,
    });
    return Response.json({ installed }, { status: 201 });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The recipe could not be installed.",
      "recipes"
    );
  }
}
