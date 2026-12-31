import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  type AppSort,
  AppsServiceError,
  createAppConnection,
  getAppsCatalogPage,
} from "@/lib/apps";
import { memberUserId } from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";

function serviceErrorResponse(error: unknown) {
  if (error instanceof AppsServiceError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error("[apps] Apps service request failed");
  return Response.json(
    { error: "Apps are temporarily unavailable. Please try again." },
    { status: 503 }
  );
}

export async function GET(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json({ error: "Sign in to browse Apps." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const search = (searchParams.get("search") ?? "").slice(0, 120);
  const category = (searchParams.get("category") ?? "").slice(0, 80);
  const connectedOnly = searchParams.get("connected") === "1";
  const sort: AppSort =
    searchParams.get("sort") === "connected" ? "connected" : "default";

  try {
    const result = await getAppsCatalogPage({
      category: category || undefined,
      connectedOnly,
      page,
      search,
      sort,
      userId,
    });
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

const connectRequestSchema = z.object({
  // The owner's name for this account. Blank or missing lets Composio name it.
  alias: z.string().max(200).optional(),
  // Where to return after the app signs in. Only the setup dialog may ask for
  // a return, so the callback cannot send people anywhere else.
  returnTo: z
    .string()
    .regex(/^\/chat(\?onboarding=[a-z-]+)?$/)
    .optional(),
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/),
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
      { error: "Sign in to connect an app." },
      { status: 401 }
    );
  }

  let body: z.infer<typeof connectRequestSchema>;
  try {
    body = connectRequestSchema.parse(await request.json());
  } catch {
    return Response.json(
      { error: "Choose a valid app to connect." },
      { status: 400 }
    );
  }

  try {
    const callbackUrl = new URL(
      `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${body.returnTo ?? "/apps"}`,
      request.url
    );
    callbackUrl.searchParams.set("connected", body.slug);
    const result = await createAppConnection({
      alias: body.alias,
      callbackUrl: callbackUrl.toString(),
      slug: body.slug,
      userId,
    });
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
