import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { refreshNumberWebhooks } from "@/lib/voice/service";

// Gives the owner's existing numbers the current webhooks, including the status callback
// that reports missed inbound calls. Safe to run more than once.
export async function POST() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  try {
    const updated = await refreshNumberWebhooks(userId);
    return Response.json({ updated });
  } catch (error) {
    console.error(
      "[numbers] webhook refresh failed",
      error instanceof Error ? error.message : error
    );
    return Response.json(
      { error: "Could not update your numbers. Try again." },
      { status: 502 }
    );
  }
}
