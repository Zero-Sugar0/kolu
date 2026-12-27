import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { dispatchDueRecipes } from "@/lib/recipes/dispatch";

// Called hourly by QStash. QStash signs each request;
// verifySignatureAppRouter rejects anything else. The proxy lets this route
// through with no browser session so that signature check can run.
// An idle tick only lists due recipes. The catalog, skills, and durable runner
// load only when a recipe is actually due.
export const maxDuration = 60;

async function handler() {
  const result = await dispatchDueRecipes();
  return Response.json(result);
}

export const POST = verifySignatureAppRouter(handler);
