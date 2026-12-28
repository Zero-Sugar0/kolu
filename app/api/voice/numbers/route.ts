import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { parseNumberCountry } from "@/lib/voice/number-country";
import { buyNumberSchema } from "@/lib/voice/schemas";
import { buyPhoneNumber, quotePhoneNumber } from "@/lib/voice/service";
import { listPhoneNumbers } from "@/lib/voice/store";
import { describeVoiceError, TwilioError } from "@/lib/voice/twilio";

export async function GET(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const country = parseNumberCountry(
    new URL(request.url).searchParams.get("country")
  );
  if (!country) {
    return badInput("Choose United States (US) or Canada (CA)");
  }
  const [numbers, quote] = await Promise.all([
    listPhoneNumbers(userId),
    quotePhoneNumber(country),
  ]);
  return Response.json({ numbers, quote });
}

export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = buyNumberSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the number");
  }
  try {
    const number = await buyPhoneNumber(userId, {
      country: parsed.data.country,
      e164: parsed.data.e164,
      locality: parsed.data.locality ?? null,
      region: parsed.data.region ?? null,
    });
    return Response.json({ number }, { status: 201 });
  } catch (error) {
    console.error("[voice] buy number failed", describeVoiceError(error));
    if (error instanceof TwilioError && error.status === 400) {
      return Response.json(
        {
          error: `Twilio could not sell that number: ${error.message}.`,
        },
        { status: 400 }
      );
    }
    return Response.json(
      { error: "That number could not be bought. Try another." },
      { status: 502 }
    );
  }
}
