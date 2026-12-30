import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { setLeadStatus, updateLeadDetails } from "@/lib/autopilot/store";
import { planDenial } from "@/lib/billing/plan-denial";

// The owner's actions on one lead: approve it, skip it, or edit its details. Owner only.
const bodySchema = z.union([
  z.object({ action: z.enum(["approve", "skip"]) }),
  z.object({
    company: z.string().max(200).nullable().optional(),
    email: z.string().email().max(320).nullable().optional(),
    name: z.string().min(1).max(200).optional(),
    title: z.string().max(200).nullable().optional(),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const denied = await planDenial(session);
  if (denied) {
    return denied;
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Check the lead's details and try again." },
      { status: 400 }
    );
  }
  const { id } = await params;
  const body = parsed.data;
  const updated =
    "action" in body
      ? await setLeadStatus(
          session.user.id,
          id,
          body.action === "approve" ? "qualified" : "not_interested"
        )
      : await updateLeadDetails(session.user.id, id, body);
  if (!updated) {
    return Response.json({ error: "Lead not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
