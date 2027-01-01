import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { signIn } from "@/app/(auth)/auth";
import { safeNextPath } from "@/lib/auth/redirects";
import { getAuthSecret } from "@/lib/auth/secret";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { isDevelopmentEnvironment } from "@/lib/constants";
import { rateLimit } from "@/lib/ratelimit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const redirectUrl = safeNextPath(searchParams.get("redirectUrl")) ?? "/";
  const ip = clientIpFromHeaders(request.headers) ?? "unknown";
  const allowed = await rateLimit({
    identifier: ip,
    limit: 120,
    prefix: "guest-bootstrap",
    window: "1 h",
  });
  if (!allowed.success) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const token = await getToken({
    req: request,
    secret: getAuthSecret(),
    secureCookie: !isDevelopmentEnvironment,
  });

  if (token) {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    return NextResponse.redirect(new URL(`${base}/`, request.url));
  }

  return signIn("guest", { redirect: true, redirectTo: redirectUrl });
}
