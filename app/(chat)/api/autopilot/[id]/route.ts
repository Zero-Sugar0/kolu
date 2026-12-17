import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { setAutopilotStatus } from "@/lib/autopilot/store";

// Pauses, resumes or stops an autopilot. Owner only: another owner's autopilot is not changed.
const bodySchema = z.object({
  status: z.enum(["active", "paused", "stopped"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const { id } = await params;
  await setAutopilotStatus(session.user.id, id, parsed.data.status);
  return Response.json({ ok: true });
}
