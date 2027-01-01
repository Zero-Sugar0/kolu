import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import {
  overageSpendCapCents,
  setOverageSpendCapCents,
} from "@/lib/billing/cap";
import { guestRegex } from "@/lib/constants";
import { canManageBilling } from "@/lib/workspace/rules";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return NextResponse.json({ error: "Sign in." }, { status: 401 });
  }
  const cap = await overageSpendCapCents(session.user.id);
  return NextResponse.json({ capCents: cap });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!(session?.user?.id && session.user.email)) {
    return NextResponse.json({ error: "Sign in." }, { status: 401 });
  }
  if (guestRegex.test(session.user.email)) {
    return NextResponse.json({ error: "Sign in." }, { status: 403 });
  }
  if (!canManageBilling(session.user.role)) {
    return NextResponse.json(
      { error: "Ask the team owner to change the cap." },
      { status: 403 }
    );
  }
  const body = (await request.json().catch(() => null)) as {
    capUsd?: unknown;
  } | null;
  if (body?.capUsd === null || body?.capUsd === "") {
    await setOverageSpendCapCents(session.user.id, null);
    return NextResponse.json({ capCents: null });
  }
  const capUsd = typeof body?.capUsd === "number" ? body.capUsd : Number.NaN;
  if (!(Number.isFinite(capUsd) && capUsd >= 0)) {
    return NextResponse.json(
      { error: "Enter a cap of zero or more, or leave it empty." },
      { status: 400 }
    );
  }
  const capCents = Math.round(capUsd * 100);
  await setOverageSpendCapCents(session.user.id, capCents);
  return NextResponse.json({ capCents });
}
