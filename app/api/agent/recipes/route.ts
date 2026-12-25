import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { dispatchDueRecipes } from "@/lib/recipes/dispatch";

export const maxDuration = 60;

async function handler() {
  const result = await dispatchDueRecipes();
  return Response.json(result);
}

export const POST = verifySignatureAppRouter(handler);
