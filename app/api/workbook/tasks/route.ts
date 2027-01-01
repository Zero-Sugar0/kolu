import { z } from "zod";
import { createTask } from "@/lib/business/store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";
import { generateUUID } from "@/lib/utils";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const bodySchema = z.object({
  assignee: z.string().max(120).optional(),
  description: z.string().max(4000).optional(),
  dueAt: z.iso.datetime({ offset: true }).optional(),
  planId: z.uuid().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  title: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the task");
  }
  try {
    const created = await createTask({
      assignee: parsed.data.assignee,
      description: parsed.data.description,
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : undefined,
      idempotencyKey: generateUUID(),
      planId: parsed.data.planId,
      priority: parsed.data.priority,
      title: parsed.data.title.trim(),
      userId,
    });
    return Response.json({ task: created.task }, { status: 201 });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The task could not be saved.",
      "workbook-tasks"
    );
  }
}
