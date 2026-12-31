// Routes that QStash, Polar, and other providers call with no browser session.
// Each handler verifies its own signature before it does any work. The proxy
// must let these through; otherwise it answers 401 before that check runs.
export const PUBLIC_WEBHOOK_ROUTES = [
  "/api/agent/callback",
  "/api/agent/event",
  "/api/agent/followup",
  "/api/agent/account-purge",
  "/api/agent/memory-maintain",
  "/api/agent/recipes",
  "/api/agent/recipes-tick",
  "/api/forge/poll",
  "/api/webhooks/composio",
  "/api/webhooks/recall",
  "/api/webhooks/recall/video",
  "/api/webhooks/recall/worker",
  "/api/webhooks/photon",
  "/api/webhooks/polar",
  "/api/agent/daily-check",
  "/api/missions/watchdog",
  "/api/voice/numbers/billing",
  "/api/billing/charges/retry",
  "/api/agent/autopilot",
  "/api/webhooks/whatsapp",
  "/api/webhooks/slack",
  "/api/webhooks/telegram",
  "/api/workflows/missions",
  "/api/voice/status",
  "/api/voice/amd",
  "/api/voice/hold",
] as const;

const PUBLIC_WEBHOOK_ROUTE_SET = new Set<string>(PUBLIC_WEBHOOK_ROUTES);

export function isPublicWebhookRoute(routePath: string): boolean {
  return PUBLIC_WEBHOOK_ROUTE_SET.has(routePath);
}

// Twilio Play fetches the bundled hold track with no browser session.
export function isPublicHoldMusic(routePath: string): boolean {
  return routePath === "/hold-music.wav";
}

// Unauthenticated page visits start a guest session. HEAD and OPTIONS probes
// should not, and API calls get a 401 instead of a redirect.
export function shouldBootstrapGuest(input: {
  hasToken: boolean;
  method: string;
  routePath: string;
}): boolean {
  if (input.hasToken) {
    return false;
  }
  if (input.routePath.startsWith("/api/")) {
    return false;
  }
  const method = input.method.toUpperCase();
  return method !== "HEAD" && method !== "OPTIONS";
}
