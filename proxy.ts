import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret } from "./lib/auth/secret";
import { guestRegex, isDevelopmentEnvironment } from "./lib/constants";
import { isMemberOnlyPage } from "./lib/guest-access";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/ping")) {
    return new Response("pong", { status: 200 });
  }

  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Provider webhooks and QStash workers have no browser session. Each route
  // performs its own signature verification before accepting a request.
  const publicWebhookRoutes = new Set([
    "/api/agent/callback",
    "/api/agent/event",
    "/api/forge/poll",
    "/api/webhooks/composio",
    "/api/webhooks/recall",
    "/api/webhooks/recall/worker",
    "/api/webhooks/photon",
    // Polar signs each event; the route verifies the signature before it writes.
    "/api/webhooks/polar",
    // Run by QStash, which signs each request; the route verifies the signature.
    "/api/agent/daily-check",
    // Run by QStash, which signs each request; the route verifies the signature.
    "/api/missions/watchdog",
    // Run by QStash, which signs each request; the route verifies the signature.
    "/api/voice/numbers/billing",
    // Run by QStash, which signs each request; the route verifies the signature.
    "/api/agent/autopilot",
    "/api/webhooks/whatsapp",
    "/api/webhooks/slack",
    "/api/webhooks/telegram",
    "/api/workflows/missions",
    "/api/voice/status",
  ]);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const routePath = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length) || "/"
    : pathname;
  if (publicWebhookRoutes.has(routePath)) {
    return NextResponse.next();
  }
  // The voice bridge calls these from Railway with no browser session. Each
  // route checks the bridge's signature before it does anything.
  if (routePath.startsWith("/api/voice/bridge/")) {
    return NextResponse.next();
  }
  // Shared file links are fetched by outside services with no browser session.
  // The route checks each link's signature and expiry before it serves a file.
  if (routePath.startsWith("/api/files/share/")) {
    return NextResponse.next();
  }
  // The meeting voice agent calls its own think endpoint with a per-meeting token.
  if (routePath.startsWith("/api/meetings/think/")) {
    return NextResponse.next();
  }
  // The meeting voice agent calls its tool endpoints with a per-meeting token, and each route checks
  // that token before it runs anything. There is no browser session on these calls.
  if (routePath.startsWith("/api/meetings/tools/")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: getAuthSecret(),
    secureCookie: !isDevelopmentEnvironment,
  });

  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

  if (!token) {
    // API calls get a 401, not a redirect. A redirect keeps the POST method, so the
    // guest route (GET only) answered with 405.
    if (routePath.startsWith("/api/")) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const redirectUrl = encodeURIComponent(new URL(request.url).pathname);

    return NextResponse.redirect(
      new URL(`${base}/api/auth/guest?redirectUrl=${redirectUrl}`, request.url)
    );
  }

  const isGuest = guestRegex.test(token?.email ?? "");

  // Signed-in members belong in the chat, not on the landing page.
  if (token && !isGuest && ["/", "/login", "/register"].includes(pathname)) {
    return NextResponse.redirect(new URL(`${base}/chat`, request.url));
  }

  // Guests can chat, see documents and check the weather. Other pages need an
  // account, so they go to sign-in.
  if (isGuest && isMemberOnlyPage(routePath) && !routePath.startsWith("/api")) {
    return NextResponse.redirect(new URL(`${base}/login`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/chat/:id",
    "/api/:path*",
    "/login",
    "/register",

    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
