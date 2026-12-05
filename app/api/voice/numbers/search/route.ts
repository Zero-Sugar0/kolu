import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { ensureVoiceAccount, quotePhoneNumber } from "@/lib/voice/service";
import { searchLocalNumbers } from "@/lib/voice/twilio";

export async function GET(request: Request) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const url = new URL(request.url);
  const areaCode = url.searchParams.get("areaCode")?.replace(/\D/g, "") ?? "";
  const contains =
    url.searchParams.get("contains")?.replace(/[^0-9A-Za-z]/g, "") ?? "";
  if (areaCode && !/^\d{3}$/.test(areaCode)) {
    return badInput("Area code must be three digits");
  }
  if (contains.length > 10) {
    return badInput("Search for at most 10 characters");
  }
  try {
    const [account, quote] = await Promise.all([
      ensureVoiceAccount(userId),
      quotePhoneNumber(),
    ]);
    const numbers = await searchLocalNumbers(account, {
      areaCode: areaCode || undefined,
      contains: contains || undefined,
    });
    return Response.json({ numbers, quote });
  } catch (error) {
    console.error(
      "[voice] number search failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return Response.json(
      { error: "Numbers could not be searched right now." },
      { status: 502 }
    );
  }
}
