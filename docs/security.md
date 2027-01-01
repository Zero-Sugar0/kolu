# Security

This page records the browser, webhook, and abuse controls that sit in front of the app. Auth, guest access, and workspace roles are in [auth-and-workspaces.md](auth-and-workspaces.md).

## Browser headers

[`next.config.ts`](../next.config.ts) sets the headers for every path. [`proxy.ts`](../proxy.ts) repeats them on gated responses.

Cache Components prerenders pages, so a per-request CSP nonce cannot be written into the static shell. The policy still limits script hosts and blocks framing. Inline scripts stay allowed because Next.js and the theme boot script need them.

| Header | Value |
| --- | --- |
| Content-Security-Policy | Allows this origin, Pyodide on `cdn.jsdelivr.net`, Deepgram, Vercel Analytics, BotID (`'self'` rewrite and `https://api.vercel.com`), and `https:` frames for the computer live view. |
| Strict-Transport-Security | `max-age=63072000; includeSubDomains` |
| X-Frame-Options | `DENY` (CSP also sets `frame-ancestors 'none'`) |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `strict-origin-when-cross-origin` |
| Permissions-Policy | Microphone allowed for this origin (dictation and call preview). Camera, geolocation, and payment are off. |

## Rate limits

[`lib/ratelimit.ts`](../lib/ratelimit.ts) is the shared helper. It uses `@upstash/ratelimit` against `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or the Vercel KV REST pair) when those are set, otherwise `REDIS_URL`. If Redis is missing, an in-memory counter still applies for that process.

Unauthenticated endpoints that use it:

- Sign-in and registration server actions
- Password reset, reset confirmation, and confirmation-email resend
- `POST /api/auth/*` (NextAuth)
- Guest creation (`POST /api/auth/guest`)
- Guest chat (`POST /api/chat`)
- The public contact form

A later bot-protection change can call the same `rateLimit({ prefix, identifier, limit, window })` helper with its own prefix.

## Webhooks

Every public webhook verifies a signature before it does work. Unsigned requests are rejected.

| Source | Check | Replay |
| --- | --- | --- |
| Polar | SDK `validateEvent` (Standard Webhooks timestamp) | `webhook-id` remembered after a successful 202 |
| Composio | HMAC + 5 minute timestamp skew | `webhook-id` remembered after success |
| Recall | Workspace / Svix HMAC + 5 minute skew | Inbox primary key on the event id |
| QStash HTTP | JWT signature, expiry, and public URL | JWT `jti` remembered after a 2xx. Failed attempts can retry. The replay store keeps a Redis client when `REDIS_URL` is set; tests close it with `closeWebhookReplayClient()`. |
| Upstash Workflow missions | `@upstash/workflow` `serve` | Relies on JWT expiry; step retries must be allowed to repeat |
| Twilio voice | `X-Twilio-Signature` against the public callback URL | Status updates are idempotent |
| Voice bridge | HMAC + 5 minute skew | Signature claimed in Redis. Tests close that client with `closeBridgeReplayClient()`. |
| Slack, Telegram, WhatsApp, Photon | Provider adapter secrets | Adapter / Redis state |

There is no inbound Resend webhook and no Twilio SMS webhook. WhatsApp is Meta, not Twilio.

Twilio callbacks are verified against `PUBLIC_API_BASE_URL` (the URL Twilio was given), not `request.url`, so a proxy cannot change the signed host.

## Secrets

Only `NEXT_PUBLIC_BASE_PATH` is public. Server modules that read API keys use `import "server-only"` unless the proxy must import them (`lib/auth/secret.ts`).

## Client errors

API routes and server actions use [`lib/security/client-error.ts`](../lib/security/client-error.ts). Typed validation errors (`PublicError`, Zod, and the existing domain errors such as `CalendarError`) keep their message. Any other failure is logged with a short reference id, and the client sees a generic message plus that id.

## Outbound URL fetches

TinyFish page reads resolve each hostname with `dns.lookup` and refuse the URL when any answer is loopback, private, link-local, metadata, CGNAT, or an IPv4-mapped form of those ranges. Document image loads use [`fetchPublicUrl`](../lib/security/ssrf.ts), which pins the checked address with an undici `Agent` `connect.lookup` and repeats the check on every redirect.

## Dependency audit

CI runs `pnpm audit --audit-level=high`. Compatible patched versions are forced with `pnpm.overrides` in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml): `kysely`, `brace-expansion@5`, `markdown-it@14`, `linkify-it@5`, nested Zod 4.1, `source-map-js`, `lodash-es`, `dompurify`, `parse5@7`, `unzipper`, and `tar@>=8.0.2`. Daytona SDK 2.24.0 accepts tar 8 and converts `tar.create()` into a Node stream when the packer no longer returns one, so computer file sync keeps working.
