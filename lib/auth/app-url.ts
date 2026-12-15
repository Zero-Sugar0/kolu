import "server-only";

// The address this deployment is reached at, used for links in email. It comes
// from configuration and never from the request's Host header, so a forged
// header cannot send a reset link to another site.
export function appUrl(path: string): string {
  const configured =
    process.env.APP_URL ??
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : undefined) ??
    "http://localhost:3000";
  const base = configured.replace(/\/$/, "");
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${base}${basePath}${path}`;
}
