import { z } from "zod";
import { deleteMemoryById, updateMemoryById } from "@/lib/business/store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const patchSchema = z.object({
  content: z.string().min(1).max(2000),
  kind: z.enum(["company", "preference", "project", "fact"]).optional(),
});

// The owner edits one business-memory fact from the Memory page.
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
    return badInput("That memory could not be found.");
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the memory");
  }
  try {
    const saved = await updateMemoryById({
      content: parsed.data.content,
      id,
      kind: parsed.data.kind,
      userId,
    });
    if (!saved) {
      return Response.json({ error: "Memory not found." }, { status: 404 });
    }
    return Response.json({ memory: saved });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The memory could not be saved.",
      "workbook-memory"
    );
  }
}

// The owner deletes one memory from the Memory page. The agent forgets memory on
// request through its own tools.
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
    return badInput("That memory could not be found.");
  }
  const deleted = await deleteMemoryById({ id, userId });
  if (!deleted) {
    return Response.json({ error: "Memory not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
