import "server-only";
import { createPolar } from "@polar-sh/sdk/2026-10";

// Polar's sandbox is a separate account with its own products, meters, tokens
// and webhooks. POLAR_ENVIRONMENT=sandbox points the app at it, so test payments
// never touch live billing. Anything else means production.
export function polarEnvironment(): "production" | "sandbox" {
  return process.env.POLAR_ENVIRONMENT === "sandbox" ? "sandbox" : "production";
}

export function createAppPolar(accessToken: string) {
  return createPolar({ accessToken, environment: polarEnvironment() });
}
