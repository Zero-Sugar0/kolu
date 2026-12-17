import { currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { removeDoNotCall } from "@/lib/voice/store";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  await removeDoNotCall(userId, (await params).id);
  return new Response(null, { status: 204 });
}
