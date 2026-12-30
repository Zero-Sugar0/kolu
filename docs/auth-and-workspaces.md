# Auth and workspaces

## Auth

NextAuth v5 lives in [`app/(auth)/auth.ts`](<../app/(auth)/auth.ts>). Routes: `/api/auth/*`, including the guest provider.

- `AUTH_SECRET` is required.
- Email/password accounts must verify email before sign-in.
- `deletionRequestedAt` blocks login. The daily purge does not delete the account until `ACCOUNT_PURGE_ENABLED=true`. See [payment/polar.md](payment/polar.md).
- Confirmation, reset, and invite mail use Resend when `RESEND_API_KEY` is set. `EMAIL_FROM` must be on a verified domain. Outside production, missing Resend writes the message to the server log.
- Links use `APP_URL`, then `PUBLIC_API_BASE_URL`, then the Vercel URL. See [`lib/auth/app-url.ts`](../lib/auth/app-url.ts).

Guests are created by the guest credential provider. `proxy.ts` bootstraps a guest on pages. Guest chat is limited. See [models.md](models.md).

## Workspaces

A workspace can have an owner, admins, and members ([`lib/workspace/rules.ts`](../lib/workspace/rules.ts)).

- `session.user.id` — workspace owner id used for data scope
- `session.user.actorId` — signed-in account
- `session.user.role` — `owner`, `admin`, or `member`

Resolution: [`lib/workspace/queries.ts`](../lib/workspace/queries.ts). No membership row means the account is the owner of its own workspace.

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
