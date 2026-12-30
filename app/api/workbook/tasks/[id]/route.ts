import { z } from "zod";
import { archiveTask, updateTask } from "@/lib/business/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const patchSchema = z.object({
  assignee: z.string().max(120).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  dueAt: z.iso.datetime({ offset: true }).nullable().optional(),
  planId: z.uuid().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.enum(["open", "in_progress", "done", "cancelled"]).optional(),
  title: z.string().min(1).max(200).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return badInput("That task could not be found.");
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the task");
  }
  const patch: {
    assignee?: string | null;
    description?: string | null;
    dueAt?: Date | null;
    planId?: string | null;
    priority?: "low" | "medium" | "high" | "urgent";
    status?: "open" | "in_progress" | "done" | "cancelled";
    title?: string;
  } = {};
  if (parsed.data.planId !== undefined) {
    patch.planId = parsed.data.planId;
  }
  if (parsed.data.assignee !== undefined) {
    patch.assignee = parsed.data.assignee;
  }
  if (parsed.data.description !== undefined) {
    patch.description = parsed.data.description;
  }
  if (parsed.data.dueAt !== undefined) {
    patch.dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
  }
  if (parsed.data.priority !== undefined) {
    patch.priority = parsed.data.priority;
  }
  if (parsed.data.status !== undefined) {
    patch.status = parsed.data.status;
  }
  if (parsed.data.title !== undefined) {
    patch.title = parsed.data.title.trim();
  }
  const updated = await updateTask({
    patch,
    taskId: id,
    userId,
  });
  if (!updated) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }
  return Response.json({ task: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return badInput("That task could not be found.");
  }
  const archived = await archiveTask({ taskId: id, userId });
  if (!archived) {
    return Response.json({ error: "Task not found." }, { status: 404 });
  }
  return Response.json({ task: archived });
}
