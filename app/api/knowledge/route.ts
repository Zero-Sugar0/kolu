import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { createKnowledge, listKnowledge } from "@/lib/knowledge/store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";

const createSchema = z.object({
  content: z.string().min(1).max(8000),
  tags: z.array(z.string().max(40)).max(10).optional(),
  title: z.string().min(1).max(160),
});

export async function GET() {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({ entries: await listKnowledge(session.user.id) });
}

export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid entry" }, { status: 400 });
  }
  try {
    const entry = await createKnowledge(session.user.id, parsed.data, "owner");
    return Response.json({ entry }, { status: 201 });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The knowledge entry could not be saved.",
      "knowledge"
    );
  }
}
