# 16 — `discover → inspect → run` & Spend Governance

Operational handbook for running Reach cleanly, cheaply, and safely.

## The Three-Tool Contract

| Tool | Cost | Purpose |
| --- | :---: | --- |
| `reachDiscover` | **FREE** | Natural-language catalog search; returns ranked cards with health metrics & prices |
| `reachInspect` | **FREE** | Exact input schema, output shape, billing model & current price |
| `reachRun` | **PAID** | Executes the endpoint (the **only** tool that spends included credit) |

Supporting workspace controls: check **included credit & funds held for in-flight runs**, list workspaces (`(not available in this app)`), and list/inspect/release **persistent owned resources** (like phone numbers).

## Billing Models — Pick the Right One

- **Per-call:** Flat fee per execution (best for rich bulk queries where you want many rows).
- **Per-result:** Fee per item returned, sometimes with a small base fee (best for small targeted lookups—always cap `limit`!).
- **Free tiers / promotions:** Several endpoints (e.g., DefiLlama, limited-time search/browser tools) cost `$0`—check `discover` before picking a paid duplicate.

## Budget Caps, Errors & Disputes

- **Hard caps:** Every `reachRun` takes `maxCostUsd` (default $0.50, max $5). If the owner's price is above it, or the shared included credit cannot cover it, the run is refused with `refused: true` and nothing is charged. Surface that cleanly to the owner. Do not work around the cap, for example by splitting one run into several.
- **Provider errors aren't billed:** If an upstream provider fails, don't retry in a tight loop; switch deliberately or escalate.
- **Stop & dispute:** Long runs can be checked with `reachRunStatus`. Broken or useless outputs should be flagged to the owner, who can raise them with the provider.
- **Large outputs:** Pull only the fields the task needs and summarize them. Do not paste raw dumps into the reply.
- **Credit top-ups:** Never attempt to add funds. If credit runs out, tell the owner.
