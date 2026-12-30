import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { retryInteractionFollowup } from "@/lib/followups/service";

const bodySchema = z.object({
  key: z.string().regex(/^(meeting|call):[A-Za-z0-9_-]{1,80}$/),
});

export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid follow-up" }, { status: 400 });
  }
  const retried = await retryInteractionFollowup(
    session.user.id,
    parsed.data.key
  );
  if (!retried) {
    return Response.json({ error: "cannot retry" }, { status: 409 });
  }
  return Response.json({ ok: true });
}
