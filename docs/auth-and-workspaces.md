# Auth and workspaces

## Auth

NextAuth v5 lives in [`app/(auth)/auth.ts`](<../app/(auth)/auth.ts>). Routes: `/api/auth/*`, including the guest provider.

- `AUTH_SECRET` is required.
- Email/password accounts must verify email before sign-in.
- Addresses are stored and looked up in lowercase (`normalizeEmail`). Sign-in, registration, password reset, and confirmation all use that form, so `Ada@Example.com` and `ada@example.com` are the same account.
- `User.email` is unique ignoring case (`User_email_lower_idx`, migration `0096`). Registration still checks for an existing row, and a concurrent second insert is rejected by that index. See [database.md](database.md) for the production pre-check.
- `deletionRequestedAt` blocks login. The daily purge does not delete the account until `ACCOUNT_PURGE_ENABLED=true`. See [payment/polar.md](payment/polar.md).
- Confirmation, reset, invite, and public contact-form mail use Resend when `RESEND_API_KEY` is set. `EMAIL_FROM` must be on a verified domain. Outside production, missing Resend writes the message to the server log.
- Sign-in, registration, password reset, confirmation resend, NextAuth POST, and guest bootstrap are rate limited. See [security.md](security.md).
- The `/contact` form delivers to `LEGAL_CONTACT_EMAIL`, or to `PLATFORM_OWNER_EMAIL` when that is unset. Reply-To is the sender. If neither inbox nor Resend is configured, the form returns an honest unavailable message.
- Links use `APP_URL`, then `PUBLIC_API_BASE_URL`, then the Vercel URL. See [`lib/auth/app-url.ts`](../lib/auth/app-url.ts).

Guests are created by the guest credential provider. Pages no longer create a guest on GET. The browser calls `POST /api/auth/guest` when the visitor sends the first chat message or uploads a file. Guest chat is limited. See [models.md](models.md) and [bot-protection.md](bot-protection.md). A new guest email is `guest-<uuid>`, which stays unique when two guests are created in the same millisecond. Older guests still use `guest-<digits>`. If a unique-email insert races, guest creation retries with a new address. `guestRegex` matches both forms, plus rewritten extras from migration `0096`. Member APIs reject `session.user.type === "guest"` even when the guest session is labelled role `owner`. That includes Apps, Apps events, transcription tokens, approval mode, missions, and voice previews. Guest chat, documents, files, and history stay available.

## Workspaces

A workspace can have an owner, admins, and members ([`lib/workspace/rules.ts`](../lib/workspace/rules.ts)).

- `session.user.id` — workspace owner id used for data scope
- `session.user.actorId` — signed-in account
- `session.user.role` — `owner`, `admin`, or `member`

Resolution: [`lib/workspace/queries.ts`](../lib/workspace/queries.ts). No membership row means the account is the owner of its own workspace.

Owner and admins (`canManageTeam`) change owner-wide settings: approval mode, follow-up send settings, and deciding a chat approval card. Deleting every chat in the workspace is the same. A member can still read those settings and open an approval card. Plan, checkout, and account export stay owner-only (`canManageBilling` / role `owner`).

Team UI: `/settings/team`. Invites: `/invite/[token]`. Schema: migration `0060_email_auth_and_workspaces`.

## Onboarding

`POST /api/onboarding` saves business facts and knowledge, then fills the `profile`, `business`, and `brand-voice` memory files when those files are still the seeded default or were last written by onboarding. Saving requires an active plan (`currentPlanOwner()`).

## Platform owner dashboard

`/yed/admin` is the platform operator view, not the tenant settings page. [`lib/admin/guard.ts`](../lib/admin/guard.ts) compares the signed-in account email to `PLATFORM_OWNER_EMAIL`. Anyone else gets 404.

Pages include accounts, activity, alerts, calls, cohorts, funnel, operations, and revenue.

## Tests

```bash
pnpm test:auth
pnpm test:onboarding
```
