import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { drainSteers } from "@/lib/chat/steer";
import { YedError } from "@/lib/errors";

const drainSchema = z.object({ chatId: z.uuid() });

// Takes the messages a reply did not reach, so the app can send them as the next
// message. Called once a reply has ended.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return new YedError("unauthorized:vote").toResponse();
  }
  const parsed = drainSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new YedError("bad_request:api", "Send a chat id.").toResponse();
  }
  const rows = await drainSteers({
    chatId: parsed.data.chatId,
    userId: session.user.id,
  });
  return Response.json({ texts: rows.map((row) => row.text) });
}
