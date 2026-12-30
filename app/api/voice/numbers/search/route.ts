import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { parseNumberSearchParams } from "@/lib/voice/number-search";
import { ensureVoiceAccount, quotePhoneNumber } from "@/lib/voice/service";
import {
  describeVoiceError,
  searchAvailableNumbers,
  TwilioError,
} from "@/lib/voice/twilio";

export async function GET(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = parseNumberSearchParams(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return badInput(parsed.error);
  }
  try {
    const [account, quote] = await Promise.all([
      ensureVoiceAccount(userId),
      quotePhoneNumber(parsed.query.country, parsed.query.kind),
    ]);
    const numbers = await searchAvailableNumbers(account, parsed.query);
    return Response.json({ numbers, quote });
  } catch (error) {
    console.error("[voice] number search failed", describeVoiceError(error));
    // Twilio rejects a request with a 400 and a readable reason. Show the reason;
    // keep everything else generic. A 404 usually means that country or number
    // type is not available on this Twilio account.
    if (error instanceof TwilioError && error.status === 400) {
      return Response.json(
        {
          error: `Twilio could not search those numbers: ${error.message}.`,
        },
        { status: 400 }
      );
    }
    if (error instanceof TwilioError && error.status === 404) {
      return Response.json(
        {
          error:
            "Twilio has no numbers of that type in the selected country right now. Try another area code or country.",
        },
        { status: 400 }
      );
    }
    return Response.json(
      { error: "Numbers could not be searched right now." },
      { status: 502 }
    );
  }
}
