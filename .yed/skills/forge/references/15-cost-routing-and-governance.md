# 15 — Cost Control, Provider Selection & Spend Governance

*Operational playbook for using Forge responsibly like a disciplined operator.*

Forge gives YED one key across 150+ providers. Catalog prices shown to you are the owner's price, twice the catalog's own charge, with upfront pricing and strict team controls. Master these rules so YED delivers maximum insight per dollar spent.

## The Credential Ladder (Who Pays & What Wins)

Forge resolves credentials in strict priority order:
1. **Team's own registered tool / key** → used first, **unmetered**.
2. **Team's stored provider secret (virtual tool)** → used second, **unmetered**.
3. **Forge platform key** → metered from the team's prepaid balance. The owner is billed twice that catalog charge.

Always call `forgeTeamTools` before assuming a call costs balance. Use `forgeResources` for cloned voices and similar objects the team already created.

## Provider Selection Rules (No Silent Failover)

A direct provider call does **not** silently route or fail over. When multiple providers perform the same job:
1. Call `forgeGet` / compare platform options side-by-side.
2. Weigh **measured success rate**, **latency**, **returned field richness**, and **unit price**.
3. Pick consciously:
   - Prefer **high success rate + low cost** for bulk runs (100+ rows).
   - Prefer **richest schema / authority** for single high-stakes executive briefs.
   - If a call fails, switch deliberately—never retry a broken endpoint in a loop.

A routed `treg.*` tool is the exception: it picks the provider, falls back on a miss, and bills the answer it returns.

## Authentication Safety Rule (Critical)

- In this app, the Forge tools handle authentication. Never put a token into a call or a request, and never paste one into a message.

## Spend Governance Checklist for Batch Jobs

Before executing any loop >10 paid calls:
- [ ] Set `maxCostUsd` on each `forgeCall` as the owner's maximum price, and respect team daily spend caps.
- [ ] Run a **1–2 row smoke test** first to confirm schema, accuracy, and real cost.
- [ ] Deduplicate inputs (domains, emails, ASINs, URLs) before calling.
- [ ] Estimate total batch cost (`unit_cost × unique_items`) and confirm with the user if material.
- [ ] Summarize findings cleanly and save reusable results so the team never pays twice for the same lookup.
- [ ] When a price varies, plan with `price` or `usd_range` from `forgeGet`.

## When a Tool Isn't in the Catalog

If `forgeSearch` finds no suitable endpoint for a recurring business need, submit it via `forgeRequest` with the exact provider/capability needed, then briefly notify the user and fall back to web search or manual alternatives.

## Catalog rules every search follows

- **Routed tools pick the provider for you.** A common job (web search, a social profile, a person's contact details) is served by the routed tool. You do not need to name a vendor. Name a provider only when you need a field only it has.
- **Route variants.** The default `pro` route checks its answer and costs more. For a rough first look at a list, `route: "flash"` or a `:flash` id is cheaper. Use the default when someone will be emailed, called or judged on the answer.
- **Daily free.** When a tool offers it, `dailyFree` or a `:free` id uses that free call. Do not drop `:free` unless the user allows a paid call. Adyntel ad tools (`searchGoogleAds`, `searchTikTokAds`, `searchLinkedInAds`, `searchMetaAds`) have no `:free` variant, so they do not offer `dailyFree`. For a free Meta search use `searchMetaAdLibrary`. For a free LinkedIn ad search use `searchLinkedInAdLibrary`.
- **Cache.** A repeated question may be served from cache (`cacheHit`). Set `liveRefresh` when the answer must be current.
- **Own-key fallback.** If the team's own key for a provider fails, the call is retried once on the catalog key and billed. Report it when the answer says `own-key-fallback`.
- **Empty, failed, and opted-out answers.** `resultState: "empty"` is a miss and can still be billed. `upstreamFailed` means the provider failed inside a 2xx. A 451 opt-out is final for that person. Do not retry the same person with another provider. If `optedOutRows` is set, page with the provider cursor.
- **Retries.** Repeat a timed-out call with the same idempotency key. A 409 means wait and retry that key. A 410 means the first call may already have been charged; read the stored result before paying again.
- **Found contacts are not confirmed.** An email or phone number from a search is the provider's best match. Verify it before anyone sends to it. When a domain was sent, read `_treg.domain_match`.
- **Price before you spend.** Plan with the owner price shown by `forgeGet`. Set `maxCostUsd` on every call, and stop before the agreed total in any batch.
- **Downloads and stored results.** If a result includes `downloads`, give the user the matching url. Recover a lost answer with `forgeCallResult`, paging with `offset` and `maxChars`.
