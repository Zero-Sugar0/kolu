import "server-only";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

// The public address of this app, for Twilio's callbacks. It uses the same
// settings as the webhook routes, and must be https.
export function appBaseUrl(): string {
  const configured =
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : undefined);
  if (!configured) {
    throw new Error("No public address is set for Twilio callbacks");
  }
  const url = new URL(configured);
  if (url.protocol !== "https:") {
    throw new Error("The public address for Twilio callbacks must use https");
  }
  return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
}
