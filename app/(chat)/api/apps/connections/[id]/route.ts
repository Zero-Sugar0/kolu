import { auth } from "@/app/(auth)/auth";
import { disconnectConnectedAccount } from "@/lib/apps";

// Disconnects one of the owner's connected app accounts. Owner only; another owner's account is
// reported as not found.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await disconnectConnectedAccount(session.user.id, id);
  if (!removed) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
