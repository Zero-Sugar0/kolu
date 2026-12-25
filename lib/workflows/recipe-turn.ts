import { executeRecipeRun } from "@/lib/recipes/runner";

export type RecipeRunPayload = {
  runId: string;
};

export async function durableRecipeRun(input: RecipeRunPayload) {
  "use workflow";
  return await executeRecipeRunStep(input.runId);
}

async function executeRecipeRunStep(runId: string) {
  "use step";
  return await executeRecipeRun(runId);
}

executeRecipeRunStep.maxRetries = 2;
