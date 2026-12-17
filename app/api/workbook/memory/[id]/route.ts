import { z } from "zod";
import { deleteMemoryById } from "@/lib/business/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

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
