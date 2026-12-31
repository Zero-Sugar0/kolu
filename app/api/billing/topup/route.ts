import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import {
  BillingNotConfiguredError,
  createTopUpCheckout,
} from "@/lib/billing/checkout";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { configuredTopUpPacks, topUpPackById } from "@/lib/billing/topup-packs";
import { guestRegex } from "@/lib/constants";
import { canManageBilling } from "@/lib/workspace/rules";

export function GET() {
  const packs = configuredTopUpPacks().map((pack) => ({
    credits: pack.credits,
    id: pack.id,
  }));
  return NextResponse.json({ packs });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!(session?.user?.id && session.user.email)) {
    return NextResponse.json(
      { error: "Sign in to buy credits." },
      { status: 401 }
    );
  }
  if (guestRegex.test(session.user.email)) {
    return NextResponse.json(
      { error: "Sign in to buy credits." },
      { status: 403 }
    );
  }
  if (!canManageBilling(session.user.role)) {
    return NextResponse.json(
      { error: "Ask the team owner to buy credits." },
      { status: 403 }
    );
  }
  const plan = await entitledPlanFor(session.user.id);
  if (!plan) {
    return NextResponse.json(
      { error: "Choose a plan before buying credits." },
      { status: 403 }
    );
  }
  const body = (await request.json().catch(() => null)) as {
    pack?: unknown;
  } | null;
  const pack = typeof body?.pack === "string" ? topUpPackById(body.pack) : null;
  const productId = pack ? process.env[pack.env] : undefined;
  if (!(pack && productId)) {
    return NextResponse.json(
      { error: "That credit pack is not available." },
      { status: 400 }
    );
  }
  try {
    const url = await createTopUpCheckout({
      email: session.user.email,
      productId,
      userId: session.user.id,
    });
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof BillingNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[billing] top-up checkout failed", error);
    return NextResponse.json(
      { error: "Could not start checkout. Try again." },
      { status: 502 }
    );
  }
}
