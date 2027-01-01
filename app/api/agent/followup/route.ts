import { z } from "zod";
import { runInteractionFollowup } from "@/lib/followups/service";
import { verifyQStashSignature, withQStashReplay } from "@/lib/qstash/verify";

// Runs one queued follow-up for a finished meeting or call. QStash calls it a few
// minutes after the interaction ends. The request is checked against QStash's
// signature before anything else happens. Any failure returns 500, so QStash retries.
export const maxDuration = 120;

const bodySchema = z.object({
  key: z.string().regex(/^(meeting|call):[A-Za-z0-9_-]{1,80}$/),
});

export async function POST(request: Request) {
  const raw = await request.text();

  try {
    await verifyQStashSignature({ body: raw, request });
  } catch {
    return Response.json(
      { error: "Invalid QStash signature." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return Response.json({ error: "Invalid follow-up." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid follow-up." }, { status: 400 });
  }

  return withQStashReplay(request, async () => {
    const result = await runInteractionFollowup(parsed.data.key);
    return Response.json({ result });
  });
}
