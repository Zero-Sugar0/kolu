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
