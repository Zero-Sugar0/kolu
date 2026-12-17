import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { getSuggestionsByDocumentId } from "@/lib/db/queries";
import { YedError } from "@/lib/errors";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const documentId = searchParams.get("documentId");

  if (!documentId) {
    return new YedError(
      "bad_request:api",
      "Parameter documentId is required."
    ).toResponse();
  }

  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }

  if (!session?.user) {
    return new YedError("unauthorized:suggestions").toResponse();
  }

  const suggestions = await getSuggestionsByDocumentId({
    documentId,
  });

  const [suggestion] = suggestions;

  if (!suggestion) {
    return Response.json([], { status: 200 });
  }

  if (suggestion.userId !== session.user.id) {
    return new YedError("forbidden:api").toResponse();
  }

  return Response.json(suggestions, { status: 200 });
}
