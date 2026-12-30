import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import {
  confirmOwnerContact,
  followupBelongsToUser,
} from "@/lib/followups/contacts";
import { parseFollowupKey } from "@/lib/followups/rules";

const bodySchema = z.object({
  address: z.string().trim().min(3).max(320),
  key: z.string().regex(/^(meeting|call):[A-Za-z0-9_-]{1,80}$/),
  name: z.string().trim().min(1).max(200).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !parseFollowupKey(parsed.data?.key ?? "")) {
    return Response.json({ error: "invalid contact" }, { status: 400 });
  }
  if (!(await followupBelongsToUser(parsed.data.key, session.user.id))) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const contact = await confirmOwnerContact({
    address: parsed.data.address,
    followupKey: parsed.data.key,
    name: parsed.data.name,
    userId: session.user.id,
  });
  if (!contact) {
    return Response.json(
      { error: "Use a full email address or a phone number starting with +." },
      { status: 400 }
    );
  }
  return Response.json({ contact });
}
