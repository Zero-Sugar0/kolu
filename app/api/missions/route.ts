import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { memberUserId } from "@/lib/auth/member-access";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { YedError } from "@/lib/errors";
import { startMission } from "@/lib/missions/service";
import { listMissions } from "@/lib/missions/store";

const createSchema = z.object({
  chatId: z.uuid().nullable().optional(),
  goal: z.string().trim().min(1).max(4000),
  modelId: z.string().min(1).max(120).optional(),
  rules: z.record(z.string(), z.unknown()).optional(),
  title: z.string().trim().min(1).max(200),
});

export async function GET() {
  const session = await auth();
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({ missions: await listMissions(userId) });
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!(await entitledPlanFor(userId))) {
    return new YedError("plan:chat").toResponse();
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid mission" }, { status: 400 });
  }
  const mission = await startMission({
    ...parsed.data,
    userId,
  });
  return Response.json({ mission }, { status: 201 });
}
