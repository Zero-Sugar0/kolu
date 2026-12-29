import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { loadAutoSendRecap, saveAutoSendRecap } from "@/lib/followups/settings";

const bodySchema = z.object({
  autoSendRecap: z.boolean(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    autoSendRecap: await loadAutoSendRecap(session.user.id),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid setting" }, { status: 400 });
  }
  return Response.json({
    autoSendRecap: await saveAutoSendRecap(
      session.user.id,
      parsed.data.autoSendRecap
    ),
  });
}
