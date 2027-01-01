import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  isPublicHoldMusic,
  isPublicWebhookRoute,
  shouldBootstrapGuest,
} from "./lib/auth/public-webhook-routes";
import { getAuthSecret } from "./lib/auth/secret";
import { guestRegex, isDevelopmentEnvironment } from "./lib/constants";
import { isMemberOnlyPage } from "./lib/guest-access";
import { applySecurityHeaders } from "./lib/security/headers";

function finish(response: NextResponse | Response) {
  applySecurityHeaders(response.headers);
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/ping")) {
    return finish(new Response("pong", { status: 200 }));
  }

  if (pathname.startsWith("/api/auth")) {
    return finish(NextResponse.next());
  }

  // Provider webhooks and QStash workers have no browser session. Each route
  // performs its own signature verification before accepting a request.
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const routePath = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length) || "/"
    : pathname;
  if (isPublicWebhookRoute(routePath)) {
    return finish(NextResponse.next());
  }
  // Twilio Play fetches the queue hold track with no browser session.
  if (isPublicHoldMusic(routePath)) {
    return finish(NextResponse.next());
  }
  // The voice bridge calls these from Railway with no browser session. Each
  // route checks the bridge's signature before it does anything.
  if (routePath.startsWith("/api/voice/bridge/")) {
    return finish(NextResponse.next());
  }
  // Shared file links are fetched by outside services with no browser session.
  // The route checks each link's signature and expiry before it serves a file.
  if (routePath.startsWith("/api/files/share/")) {
    return finish(NextResponse.next());
  }
  // The meeting voice agent calls its own think endpoint with a per-meeting token.
  if (routePath.startsWith("/api/meetings/think/")) {
    return finish(NextResponse.next());
  }
  // The meeting voice agent calls its tool endpoints with a per-meeting token, and each route checks
  // that token before it runs anything. There is no browser session on these calls.
  if (routePath.startsWith("/api/meetings/tools/")) {
    return finish(NextResponse.next());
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
      return finish(
        NextResponse.json({ error: "unauthorized" }, { status: 401 })
      );
    }

    // HEAD and OPTIONS probes of a public page should not start a guest session.
    // A normal GET still goes through /api/auth/guest, then lands on the page.
    if (
      !shouldBootstrapGuest({
        hasToken: false,
        method: request.method,
        routePath,
      })
    ) {
      return finish(NextResponse.next());
    }

    const redirectUrl = encodeURIComponent(new URL(request.url).pathname);

    return finish(
      NextResponse.redirect(
        new URL(
          `${base}/api/auth/guest?redirectUrl=${redirectUrl}`,
          request.url
        )
      )
    );
  }

  const isGuest = guestRegex.test(token?.email ?? "");

  // Signed-in members belong in the chat, not on the landing page.
  if (token && !isGuest && ["/", "/login", "/register"].includes(pathname)) {
    return finish(NextResponse.redirect(new URL(`${base}/chat`, request.url)));
  }

  // Guests can chat, see documents and check the weather. Other pages need an
  // account, so they go to sign-in.
  if (isGuest && isMemberOnlyPage(routePath) && !routePath.startsWith("/api")) {
    return finish(NextResponse.redirect(new URL(`${base}/login`, request.url)));
  }

  return finish(NextResponse.next());
}

export const config = {
  matcher: [
    "/",
    "/chat/:id",
    "/api/:path*",
    "/login",
    "/register",

    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.well-known/workflow/).*)",
  ],
};
