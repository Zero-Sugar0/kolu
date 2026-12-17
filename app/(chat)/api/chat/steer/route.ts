import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { queueSteer, STEER_MAX_CHARS } from "@/lib/chat/steer";
import { YedError } from "@/lib/errors";

const steerSchema = z.object({
  chatId: z.uuid(),
  text: z.string().trim().min(1).max(STEER_MAX_CHARS),
});

// Queues a message for a reply that is still running on this chat.
export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user) {
    return new YedError("unauthorized:vote").toResponse();
  }
  const parsed = steerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new YedError(
      "bad_request:api",
      `Send a chat id and a message of up to ${STEER_MAX_CHARS} characters.`
    ).toResponse();
  }
  try {
    const id = await queueSteer({
      chatId: parsed.data.chatId,
      text: parsed.data.text,
      userId: session.user.id,
    });
    return Response.json({ id });
  } catch {
    return new YedError("not_found:chat").toResponse();
  }
}
