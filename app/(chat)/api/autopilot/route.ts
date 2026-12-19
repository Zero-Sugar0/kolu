import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { AUTOPILOT_KINDS } from "@/lib/autopilot/kinds";
import { normalizeSources } from "@/lib/autopilot/sources";
import { createAutopilot } from "@/lib/autopilot/store";
import { planDenial } from "@/lib/billing/plan-denial";

// Creates an autopilot goal from the workbook. Owner only.
const bodySchema = z.object({
  budgetDollars: z.number().positive().max(10_000).default(5),
  channels: z.array(z.string().min(1).max(40)).max(6).default([]),
  deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  goal: z.string().min(1).max(1000),
  kind: z.enum(AUTOPILOT_KINDS).default("leads"),
  name: z.string().min(1).max(120),
  profile: z
    .object({
      industries: z.array(z.string().max(80)).max(10).optional(),
      locations: z.array(z.string().max(80)).max(10).optional(),
      sources: z.array(z.string().max(40)).max(10).optional(),
      titles: z.array(z.string().max(80)).max(15).optional(),
    })
    .default({}),
  target: z.number().int().min(1).max(500),
});

export async function POST(request: Request) {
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
      { error: "Check the goal's details and try again." },
      { status: 400 }
    );
  }
  const input = parsed.data;
  const id = await createAutopilot(session.user.id, {
    budgetCents: Math.round(input.budgetDollars * 100),
    channels: input.channels,
    deadline: input.deadline ? new Date(`${input.deadline}T23:59:59Z`) : null,
    goal: input.goal,
    kind: input.kind,
    name: input.name,
    profile: {
      ...input.profile,
      sources: normalizeSources(input.profile.sources),
    },
    target: input.target,
  });
  return Response.json({ id }, { status: 201 });
}
