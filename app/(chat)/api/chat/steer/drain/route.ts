import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { takeLeftovers } from "@/lib/chat/steer";
import { YedError } from "@/lib/errors";

const drainSchema = z.object({ chatId: z.uuid() });

// Takes the messages a reply did not reach, so the app can send them as the next
// message. Called once a reply has ended.
export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user) {
    return new YedError("unauthorized:vote").toResponse();
  }
  const parsed = drainSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new YedError("bad_request:api", "Send a chat id.").toResponse();
  }
  const rows = await takeLeftovers({
    chatId: parsed.data.chatId,
    userId: session.user.id,
  });
  return Response.json({ items: rows });
}
