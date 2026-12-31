import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  createUserTrigger,
  deleteUserTrigger,
  ensureComposioWebhookSubscription,
  getComposioWebhookStatus,
  getUserEvents,
  updateUserTrigger,
} from "@/lib/app-events";
import { AppsServiceError, getConnectedToolkitSlugs } from "@/lib/apps";
import { memberUserId } from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";

function errorResponse(error: unknown) {
  if (error instanceof AppsServiceError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error("[apps/events] Composio Events operation failed", {
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return Response.json(
    { error: "Events are temporarily unavailable. Please try again." },
    { status: 503 }
  );
}

export async function GET() {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json({ error: "Sign in to view Events." }, { status: 401 });
  }
  try {
    const connected = await getConnectedToolkitSlugs(userId);
    const [data, webhookStatus] = await Promise.all([
      getUserEvents(userId, [...connected]),
      getComposioWebhookStatus(),
    ]);
    return Response.json(
      {
        ...data,
        webhookEvents: webhookStatus.enabledEvents,
        webhookUrl: webhookStatus.webhookUrl,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

const createSchema = z.object({
  config: z.record(z.string(), z.unknown()).default({}),
  pollingInterval: z.number().int().min(1).max(1440).optional(),
  slug: z
    .string()
    .min(1)
    .max(180)
    .regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(["webhook", "poll"]).optional(),
});

const operationSchema = z.object({
  operation: z.enum(["enable", "disable", "delete"]),
  triggerId: z.string().min(1).max(180),
});

export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json(
      { error: "Sign in to create Events." },
      { status: 401 }
    );
  }
  let body: z.infer<typeof createSchema>;
  try {
    body = createSchema.parse(await request.json());
  } catch {
    return Response.json(
      { error: "Choose a valid trigger and configuration." },
      { status: 400 }
    );
  }
  try {
    const connected = await getConnectedToolkitSlugs(userId);
    const data = await getUserEvents(userId, [...connected]);
    const triggerType = data.triggerTypes.find(
      (item) => item.slug === body.slug
    );
    if (!triggerType || !connected.has(triggerType.toolkit.slug)) {
      return Response.json(
        { error: "This trigger is not available for a connected app." },
        { status: 403 }
      );
    }
    const required = Array.isArray(triggerType.config.required)
      ? triggerType.config.required.filter(
          (item): item is string => typeof item === "string"
        )
      : [];
    const missing = required.filter(
      (key) => body.config[key] === undefined || body.config[key] === ""
    );
    if (missing.length) {
      return Response.json(
        {
          error: `Complete the required configuration: ${missing.join(", ")}.`,
        },
        { status: 400 }
      );
    }
    await ensureComposioWebhookSubscription();
    const result = await createUserTrigger({
      config: body.config,
      slug: body.slug,
      userId,
      ...(body.type ? { type: body.type } : {}),
      ...(body.pollingInterval
        ? { pollingInterval: body.pollingInterval }
        : {}),
    });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json(
      { error: "Sign in to manage Events." },
      { status: 401 }
    );
  }
  let body: z.infer<typeof operationSchema>;
  try {
    body = operationSchema.parse(await request.json());
  } catch {
    return Response.json(
      { error: "Choose a valid event operation." },
      { status: 400 }
    );
  }
  try {
    if (body.operation === "delete") {
      await deleteUserTrigger(userId, body.triggerId);
    } else {
      await updateUserTrigger(
        userId,
        body.triggerId,
        body.operation === "enable"
      );
    }
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
