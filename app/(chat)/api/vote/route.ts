import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import {
  getChatById,
  getMessageById,
  getVotesByChatId,
  voteMessage,
} from "@/lib/db/queries";
import { YedError } from "@/lib/errors";

const voteSchema = z.object({
  chatId: z.string(),
  messageId: z.string(),
  type: z.enum(["up", "down"]),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chatId = searchParams.get("chatId");

  if (!chatId) {
    return new YedError(
      "bad_request:api",
      "Parameter chatId is required."
    ).toResponse();
  }

  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!session?.user) {
    return new YedError("unauthorized:vote").toResponse();
  }

  const chat = await getChatById({ id: chatId });

  if (!chat) {
    return new YedError("not_found:chat").toResponse();
  }

  if (chat.userId !== session.user.id) {
    return new YedError("forbidden:vote").toResponse();
  }

  const votes = await getVotesByChatId({ id: chatId });

  return Response.json(votes, { status: 200 });
}

export async function PATCH(request: Request) {
  let chatId: string;
  let messageId: string;
  let type: "up" | "down";

  try {
    ({ chatId, messageId, type } = voteSchema.parse(await request.json()));
  } catch {
    return new YedError(
      "bad_request:api",
      "Parameters chatId, messageId, and type are required."
    ).toResponse();
  }

  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!session?.user) {
    return new YedError("unauthorized:vote").toResponse();
  }

  const chat = await getChatById({ id: chatId });

  if (!chat) {
    return new YedError("not_found:vote").toResponse();
  }

  if (chat.userId !== session.user.id) {
    return new YedError("forbidden:vote").toResponse();
  }

  const [message] = await getMessageById({ id: messageId });

  if (!message || message.chatId !== chatId) {
    return new YedError("not_found:vote").toResponse();
  }

  await voteMessage({
    chatId,
    messageId,
    type,
  });

  return new Response("Message voted", { status: 200 });
}
