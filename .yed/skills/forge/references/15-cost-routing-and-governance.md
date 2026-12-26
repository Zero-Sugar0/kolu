# 15 — Cost Control, Provider Selection & Spend Governance

*Operational playbook for using Forge responsibly like a disciplined operator.*

Forge gives YED one key across 150+ providers at **0% markup**, with upfront pricing and strict team controls. Master these rules so YED delivers maximum insight per dollar spent.

## The Credential Ladder (Who Pays & What Wins)

Forge resolves credentials in strict priority order:
1. **Team's own registered tool / key** → used first, **unmetered**.
2. **Team's stored provider secret (virtual tool)** → used second, **unmetered**.
3. **Forge platform key** → metered from the team's prepaid balance at the provider's own rate ($0 markup).

Always call `forgeTeamTools` before assuming a call costs balance.

## Provider Selection Rules (No Silent Failover)

Forge deliberately **does not** silently route or fail over between providers. When multiple providers perform the same job:
1. Call `forgeGet` / compare platform options side-by-side.
2. Weigh **measured success rate**, **latency**, **returned field richness**, and **unit price**.
3. Pick consciously:
   - Prefer **high success rate + low cost** for bulk runs (100+ rows).
   - Prefer **richest schema / authority** for single high-stakes executive briefs.
   - If a call fails, switch deliberately—never retry a broken endpoint in a loop.

## Authentication Safety Rule (Critical)

- In this app, the Forge tools handle authentication. Never put a token into a call or a request, and never paste one into a message.

## Spend Governance Checklist for Batch Jobs

Before executing any loop >10 paid calls:
- [ ] Set `maxCostUsd` on each `forgeCall` and respect team daily spend caps.
- [ ] Run a **1–2 row smoke test** first to confirm schema, accuracy, and real cost.
- [ ] Deduplicate inputs (domains, emails, ASINs, URLs) before calling.
- [ ] Estimate total batch cost (`unit_cost × unique_items`) and confirm with the user if material.
- [ ] Summarize findings cleanly and save reusable results so the team never pays twice for the same lookup.

## When a Tool Isn't in the Catalog

If `forgeSearch` finds no suitable endpoint for a recurring business need, submit it via `forgeRequest` with the exact provider/capability needed, then briefly notify the user and fall back to web search or manual alternatives.

## Treg rules every search follows

- **Routed tools pick the provider for you.** A common job (web search, a social profile, a person's contact details) is served by the routed tool. You do not need to name a vendor. Name a provider only when you need a field only it has.
- **Route variants.** The default route checks its answer and costs more. For a rough first look at a list, the faster route is cheaper. Use the default when someone will be emailed, called or judged on the answer.
- **Own-key fallback.** If the team's own key for a provider fails, the call is retried once on Treg's key and billed to the balance. Report it when the answer says so.
- **Opt-outs and refusals.** A refusal that says a person opted out is final for that person. Do not retry the same person with another provider.
- **Found contacts are not confirmed.** An email or phone number from a search is the provider's best match. Verify it before anyone sends to it.
- **Price before you spend.** Plan with the price shown by `forgeGet`. Set `maxCostUsd` on every call, and stop before the agreed total in any batch.
