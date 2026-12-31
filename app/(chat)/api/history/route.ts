import type { NextRequest } from "next/server";
import { auth } from "@/app/(auth)/auth";
import { canDeleteWorkspaceChats } from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";
import { deleteAllChatsByUserId, getChatsByUserId } from "@/lib/db/queries";
import { YedError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const limit = Math.min(
    Math.max(Number.parseInt(searchParams.get("limit") || "10", 10), 1),
    50
  );
  const startingAfter = searchParams.get("starting_after");
  const endingBefore = searchParams.get("ending_before");

  if (startingAfter && endingBefore) {
    return new YedError(
      "bad_request:api",
      "Only one of starting_after or ending_before can be provided."
    ).toResponse();
  }

  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!session?.user) {
    return new YedError("unauthorized:chat").toResponse();
  }

  const chats = await getChatsByUserId({
    endingBefore,
    id: session.user.id,
    limit,
    startingAfter,
  });

  return Response.json(chats);
}

export async function DELETE() {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!session?.user) {
    return new YedError("unauthorized:chat").toResponse();
  }

  if (!canDeleteWorkspaceChats(session)) {
    return new YedError("forbidden:auth").toResponse();
  }

  const result = await deleteAllChatsByUserId({ userId: session.user.id });

  return Response.json(result, { status: 200 });
}
