// Browser security headers. Cache Components prerenders pages, so a per-request
// CSP nonce cannot be baked into the static shell. The policy stays strict on
// hosts and framing, and allows inline scripts that Next.js and the theme boot
// script require.

export const STATIC_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
] as const;

export function contentSecurityPolicy(
  nodeEnv: string | undefined = process.env.NODE_ENV
): string {
  const isDev = nodeEnv === "development";
  const directives = [
    "default-src 'self'",
    [
      "script-src",
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      "https://cdn.jsdelivr.net",
      "https://va.vercel-scripts.com",
      // BotID serves its challenge from this origin through the app rewrite,
      // and may fall back to the Vercel bot-protection host.
      "https://api.vercel.com",
      isDev ? "'unsafe-eval'" : "",
    ]
      .filter(Boolean)
      .join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    [
      "connect-src",
      "'self'",
      "https://cdn.jsdelivr.net",
      "https://api.deepgram.com",
      "wss://api.deepgram.com",
      "https://va.vercel-scripts.com",
      "https://vitals.vercel-insights.com",
      "https://api.vercel.com",
    ].join(" "),
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    // The computer live view embeds a provider URL chosen at runtime.
    "frame-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!isDev) {
    directives.push("upgrade-insecure-requests");
  }
  return directives.join("; ");
}

export function securityHeaders(
  nodeEnv?: string
): { key: string; value: string }[] {
  return [
    ...STATIC_SECURITY_HEADERS,
    {
      key: "Content-Security-Policy",
      value: contentSecurityPolicy(nodeEnv),
    },
  ];
}

export function applySecurityHeaders(headers: Headers, nodeEnv?: string): void {
  for (const header of securityHeaders(nodeEnv)) {
    headers.set(header.key, header.value);
  }
}
