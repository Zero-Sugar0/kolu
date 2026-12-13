import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { countMessagesForChat, getChatById } from "@/lib/db/queries";

// A single count, used to decide whether the page needs the full history.
// It returns a number, not the messages, so polling stays cheap.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chatId = searchParams.get("chatId");
  if (!chatId) {
    return Response.json({ error: "chatId required" }, { status: 400 });
  }

  const [session, chat] = await Promise.all([
    auth(),
    getChatById({ id: chatId }),
  ]);
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!chat) {
    return Response.json({ count: 0 });
  }
  if (
    chat.visibility === "private" &&
    (!session?.user || session.user.id !== chat.userId)
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  return Response.json({ count: await countMessagesForChat({ id: chatId }) });
}
