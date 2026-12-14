import { and, eq } from "drizzle-orm";
import { auth } from "@/app/(auth)/auth";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";

// The live status of an event shown in the chat. Owner only: another owner's event is not found.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const [row] = await db
    .select({
      createdAt: composioTriggerEvent.createdAt,
      id: composioTriggerEvent.id,
      status: composioTriggerEvent.status,
      triggerSlug: composioTriggerEvent.triggerSlug,
      updatedAt: composioTriggerEvent.updatedAt,
    })
    .from(composioTriggerEvent)
    .where(
      and(
        eq(composioTriggerEvent.id, id),
        eq(composioTriggerEvent.userId, session.user.id)
      )
    )
    .limit(1);
  if (!row) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({
    createdAt: row.createdAt.toISOString(),
    id: row.id,
    status: row.status,
    triggerSlug: row.triggerSlug,
    updatedAt: row.updatedAt.toISOString(),
  });
}
