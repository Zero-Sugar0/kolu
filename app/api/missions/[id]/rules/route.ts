import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { editMissionRules } from "@/lib/missions/service";
import { getMission } from "@/lib/missions/store";

const patchSchema = z.object({
  autoApprove: z.array(z.string()).optional(),
  cycleEveryMinutes: z.number().int().min(1).max(43_200).optional(),
  maxContacts: z.number().int().min(0).max(1000).optional(),
  maxCycles: z.number().int().min(1).max(200).optional(),
  maxSendsPerDay: z.number().int().min(0).max(500).optional(),
  quietHours: z
    .object({
      endHour: z.number().int().min(0).max(23),
      startHour: z.number().int().min(0).max(23),
      timeZone: z.string().min(1).max(64),
    })
    .nullable()
    .optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== session.user.id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid rules" }, { status: 400 });
  }
  const result = await editMissionRules(id, parsed.data);
  return result.ok
    ? Response.json(result)
    : Response.json({ error: result.reason }, { status: 409 });
}
