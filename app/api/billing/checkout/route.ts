import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import {
  BillingNotConfiguredError,
  createPlanCheckout,
} from "@/lib/billing/checkout";
import { findPlan } from "@/lib/billing/plans";
import { guestRegex } from "@/lib/constants";

export async function POST(request: Request) {
  const session = await auth();
  if (!(session?.user?.id && session.user.email)) {
    return NextResponse.json(
      { error: "Sign in to choose a plan." },
      { status: 401 }
    );
  }
  // Guests have no account to bill, and the proxy does not block /api routes.
  if (guestRegex.test(session.user.email)) {
    return NextResponse.json(
      { error: "Sign in to choose a plan." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    plan?: unknown;
  } | null;
  const plan = typeof body?.plan === "string" ? findPlan(body.plan) : undefined;
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  }

  try {
    const url = await createPlanCheckout({
      email: session.user.email,
      origin: new URL(request.url).origin,
      plan: plan.id,
      userId: session.user.id,
    });
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof BillingNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[billing] checkout failed", error);
    return NextResponse.json(
      { error: "Could not start checkout. Try again." },
      { status: 502 }
    );
  }
}
