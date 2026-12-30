import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  deleteAutopilot,
  setAutopilotStatus,
  updateAutopilot,
} from "@/lib/autopilot/store";

const statusSchema = z.object({
  status: z.enum(["active", "paused", "stopped"]),
});
const editSchema = z.object({
  budgetDollars: z.number().positive().max(10_000).optional(),
  deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  goal: z.string().min(1).max(1000).optional(),
  name: z.string().min(1).max(120).optional(),
  target: z.number().int().min(1).max(500).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const { id } = await params;
  const status = statusSchema.safeParse(body);
  if (status.success) {
    const updated = await setAutopilotStatus(
      session.user.id,
      id,
      status.data.status
    );
    if (!updated) {
      return Response.json({ error: "Goal not found." }, { status: 404 });
    }
    return Response.json({ ok: true });
  }
  const parsed = editSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Check the goal details and try again." },
      { status: 400 }
    );
  }
  const updated = await updateAutopilot(session.user.id, id, {
    budgetCents:
      parsed.data.budgetDollars === undefined
        ? undefined
        : Math.round(parsed.data.budgetDollars * 100),
    deadline:
      parsed.data.deadline === undefined
        ? undefined
        : parsed.data.deadline
          ? new Date(`${parsed.data.deadline}T00:00:00.000Z`)
          : null,
    goal: parsed.data.goal?.trim(),
    name: parsed.data.name?.trim(),
    target: parsed.data.target,
  });
  if (!updated) {
    return Response.json({ error: "Goal not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const deleted = await deleteAutopilot(session.user.id, id);
  if (!deleted) {
    return Response.json({ error: "Goal not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
