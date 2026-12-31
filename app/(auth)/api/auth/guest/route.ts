import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { signIn } from "@/app/(auth)/auth";
import { isObviousBotUserAgent } from "@/lib/auth/bot-user-agent";
import { safeNextPath } from "@/lib/auth/redirects";
import { getAuthSecret } from "@/lib/auth/secret";
import { requestIsBot } from "@/lib/botid";
import { clientIpFromHeaders } from "@/lib/client-ip";
import {
  GUEST_CREATE_PER_IP_PER_HOUR,
  isDevelopmentEnvironment,
} from "@/lib/constants";
import { rateLimit } from "@/lib/ratelimit";

function existingToken(request: Request) {
  return getToken({
    req: request,
    secret: getAuthSecret(),
    secureCookie: !isDevelopmentEnvironment,
  });
}

// GET never creates a user. Old bookmarks land on the requested page.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const redirectUrl = safeNextPath(searchParams.get("redirectUrl")) ?? "/";
  const token = await existingToken(request);
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  if (token) {
    return NextResponse.redirect(new URL(`${base}/`, request.url));
  }
  return NextResponse.redirect(new URL(`${base}${redirectUrl}`, request.url));
}

export async function POST(request: Request) {
  const token = await existingToken(request);
  if (token) {
    return NextResponse.json({ ok: true });
  }

  if (isObviousBotUserAgent(request.headers.get("user-agent"))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (await requestIsBot()) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const ip = clientIpFromHeaders(request.headers) ?? "unknown";
  const allowed = await rateLimit({
    identifier: ip,
    limit: GUEST_CREATE_PER_IP_PER_HOUR,
    prefix: "guest-create",
    window: "1 h",
  });
  if (!allowed.success) {
    return NextResponse.json(
      {
        error:
          "Too many guest sessions from this network. Please try again later.",
      },
      { status: 429 }
    );
  }

  await signIn("guest", { redirect: false });
  return NextResponse.json({ ok: true });
}
