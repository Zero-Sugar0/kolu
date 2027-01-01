# Database

PostgreSQL via Drizzle ORM.

| Path | Role |
| --- | --- |
| [`lib/db/schema.ts`](../lib/db/schema.ts) | Schema |
| [`lib/db/queries.ts`](../lib/db/queries.ts) | Shared accessor |
| [`lib/db/migrate.ts`](../lib/db/migrate.ts) | Migrator |
| [`lib/db/migrations/`](../lib/db/migrations/) | SQL and `meta/` snapshots |
| [`drizzle.config.ts`](../drizzle.config.ts) | Kit config; reads `POSTGRES_URL` from `.env.local` |

## Commands

```bash
pnpm db:generate   # drizzle-kit generate
pnpm db:migrate    # apply lib/db/migrations
pnpm db:check      # drizzle-kit check
pnpm db:studio
```

`pnpm build` runs `tsx lib/db/migrate` before `next build`. If `POSTGRES_URL` is unset, a local build prints a skip and exits 0 so typecheck can still run. On Vercel (`VERCEL=1`) or when `NODE_ENV=production`, a missing `POSTGRES_URL` fails the build so a deploy cannot skip migrations. Set `POSTGRES_URL` in the Vercel build environment.

`pnpm db:migrate` uses `npx tsx lib/db/migrate.ts`. `pnpm build` uses `tsx lib/db/migrate`.

## Add a migration

1. Edit `lib/db/schema.ts`.
2. Run `pnpm db:generate`. Do not hand-write SQL unless you are repairing a known snapshot gap.
3. Commit the new `lib/db/migrations/00NN_*.sql` and the `meta/` files.
4. Run `pnpm db:check`.
5. Apply locally with `pnpm db:migrate`.

The latest migration on this tree is `0103` (`harsh_monster_badoon`), which adds `AppSweepPlan`: one cached read-only sweep plan per Composio toolkit, shared across owners. `0102` (`stop_calling_confirm`) adds `VoiceCall.stopCallingState`, `VoiceCall.stopCallingAskedTurn`, and `VoiceCall.stopCallingJevRejected` so an unclear stop-calling phrase waits for a yes after the assistant asks, and a Jev rejection stays recorded. `0101` (`contact_verified_department_run`) defaults new `Contact.verified` rows to false, adds `Contact.doNotContact`, and adds `DepartmentRun` checkpoints. Existing contacts keep their current verified flag. `0100` (`closed_nekra`) records whether a participant name mapping was stated or owner-confirmed, and whether the participant declined. `0099` (`pale_grey_gargoyle`) adds `ParticipantNameMap`. `0099` and `0100` are already on `main`. Apply `0101` after them. `0098` (`large_misty_knight`) adds `CreditTopUp` and `CreditTopUpDebit` for prepaid chat-credit packs, `User.overageSpendCapCents`, and the plan/top-up split on `ChatCreditReservation`. Production has already applied every migration through `0098`. `0097` (`wet_silver_surfer`) adds `BillingCharge`: one durable row per extra-number month, call, meeting, browser minute, or catalog overage, with a unique Polar idempotency key. `0096` (`broad_star_brand`) adds a unique index on `lower("User"."email")`. Duplicate guest rows (`guest-<digits>` from the old `Date.now()` generator) are rewritten first: the oldest row keeps its email, and each later guest row gets that email plus `-` plus its id. Remaining non-guest duplicates abort the migration. It never deletes accounts. `0096` was edited in place because production never recorded it: `lib/db/migrate.ts` uses the Drizzle postgres-js migrator, which stores applied migrations in `drizzle.__drizzle_migrations` (`hash`, `created_at` from the journal `when`) and decides what to run from the latest `created_at`. Production has already run every migration through `0098`. Before a production deploy that still needs `0096` on an older database, list remaining non-guest duplicates:

```sql
SELECT lower(email) AS email, count(*) AS n,
       array_agg(id ORDER BY "createdAt") AS ids,
       array_agg(email ORDER BY "createdAt") AS stored
FROM "User"
GROUP BY lower(email)
HAVING count(*) > 1;
```

Guest-only groups in that result are rewritten by `0096`. If any non-guest duplicates remain, merge or rename those accounts yourself, then deploy. Also list mixed-case addresses that the migration will lowercase:

```sql
SELECT id, email FROM "User" WHERE email <> lower(email);
```

`0095` (`clean_prodigy`) adds nullable `OwnerNotice.dedupeKey` and a unique `(userId, dedupeKey)` index so a background notice can be claimed once, and nullable `AgentTimer.deliveredFiredAt` so a recurring timer retry cannot post the same fire twice. `0094` (`vengeful_rogue`) adds `ChatCreditReservation` so a retried durable credit step cannot spend twice. `0093` (`workbook_scale_indexes`) adds indexes for Workbook pagination and the follow-up, task, and activity queries. The `PlanStep(planId, position)` index is not unique, so a deploy does not fail if older rows share a position. Reads order steps by position, then id. `0092` (`chat_active_turn`) adds a nullable in-flight turn claim on `Chat`. `0091` (`memory_file_writer`) records whether a memory file was last written by seed, onboarding, the agent, or the owner. `0090` (`memory_embeddings`) enables pgvector, adds embedding columns, memory-file chunks, extract cursors, and `User.autoMemoryEnabled`. `0089` (`memory_file_user_cascade`) deletes a user's memory files when the user row is deleted. `0088` (`background_due_indexes`) It adds indexes for daily-check owner scans and the mission watchdog. `0087` (`follow_through_phase3_review`) It adds `InteractionCommitment.escalationTaskId` and `blockedReason`. `0086` (`follow_through_phase3`) adds chase settings, loop stages, contact timeline fields, and voicemail/retry columns. `0085` (`followup_review_round2`) It adds preferred Gmail/Outlook account ids and per-approval provenance. `0084` (`followup_approval_mode`) It drops `User.autoSendRecap` and adds recap approval attribution on `InteractionFollowup`. `0083` (`follow_through_review`) adds `User.preferredMailApp` (default Gmail) and `MissionApproval.sendingAt`. `0082` (`follow_through_phase2`) adds `Contact`, `ContactIdentifier`, and `ContactInteraction`, recap fields on `InteractionFollowup`, and the retired `User.autoSendRecap` column. `Contact` is one person per business, with optional `leadId` pointing at an existing autopilot lead. A contact can hold both a phone and a verified email on `ContactIdentifier`, which is how a call recap or chaser can go by mail after the number is matched or the owner confirms the address. No new migration was needed for that. `0081` (`followup_last_swept`) adds `InteractionFollowup.lastSweptAt`. `0080` (`follow_through_phase1`) adds `InteractionCommitment`, follow-up decisions and outcome, and idempotency keys on missions and calendar events. `0079` (`meeting_purpose`) adds nullable `Meeting.purpose` and `Meeting.purposeInstructions`. Existing rows stay null. `0078` (`voice_number_country`) adds `VoicePhoneNumber.country`, defaulting existing rows to `US`. `0077` (`meeting_schema_repair`) re-applies the `0075`/`0076` meeting columns and Calendar V2 tables with `IF NOT EXISTS`, so a production database that missed those migrations can catch up. `0076` (`meeting_bundle2`) adds meeting `joinAt`, screenshare metadata, post-meeting media flags, and Calendar V2 tables. `0075` added `Meeting.chat`. `0074` added `ForgeCall`. `0073` added `ReachRunCharge`. `0072` added `MissionCycleBilling`. `0071` added `SkillLoad`. `0070_decisions_approval` added `User.approvalMode` and `DecisionLog`. See [decisions.md](decisions.md) and [skills.md](skills.md).

Mission docs that say "do not run migrations locally" are outdated. Local setup uses `pnpm db:migrate`.

## Tests

Stale guest cleanup is described in [bot-protection.md](bot-protection.md). It deletes only guest rows that have been idle for 7 days and have no plan or billing rows.

Many unit tests skip database cases when `POSTGRES_URL` is unset. CI starts an isolated Postgres service, applies migrations, and runs the database tests. Under the Node test runner, idle database connections close after one second so a suite can exit. In production, postgres-js closes idle connections after 20 seconds and recycles a connection after 30 minutes, so Neon can scale to zero after the hourly jobs finish. Never point those tests at production.
