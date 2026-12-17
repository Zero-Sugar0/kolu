import { z } from "zod";
import { getUserTimeZone, setUserTimeZone } from "@/lib/business/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const bodySchema = z.object({ timeZone: z.string().min(1).max(64) });

function isIanaZone(value: string) {
  try {
    return Boolean(
      new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions()
        .timeZone
    );
  } catch {
    return false;
  }
}

// The owner's own time zone. Calls only go out in their local hours, so it must be set.
export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json({ timeZone: await getUserTimeZone(userId) });
}

export async function PUT(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!(parsed.success && isIanaZone(parsed.data.timeZone))) {
    return badInput("Choose a time zone from the list");
  }
  await setUserTimeZone(userId, parsed.data.timeZone);
  return Response.json({ timeZone: parsed.data.timeZone });
}
