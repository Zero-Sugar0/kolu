# 16 — `discover → inspect → run` & Spend Governance

Operational handbook for running Reach cleanly, cheaply, and safely.

## The Tool Contract

| Tool | Cost | Purpose |
| --- | :---: | --- |
| `reachDiscover` | **FREE** | Natural-language catalog search; returns ranked cards with health metrics, tags, alternatives, and prices |
| `reachInspect` | **FREE** | Exact input schema (`pathParams`, `queryParams`, `body`), output shape, billing model, health, notes, and current price |
| `reachRun` | **PAID** | Executes the endpoint (the **only** tool that spends included credit) |
| `reachRunStatus` | **FREE** | Polls a run, including a large output in slices |
| `reachListRuns` | **FREE** | Finds a recent or tagged run after a timeout |
| `reachStopRun` | **FREE** | Stops a run only when it is marked stoppable |

This app does not show the catalog wallet, promo codes, or owned resources such as phone numbers.

## Discover filters

- Keep queries short. Noun phrases work better than full sentences.
- `readonly: true` keeps endpoints that change nothing outside their own response.
- `tags` / `excludeTags` accept `free`, `promotion`, and `no-markup`. Filter only when the job asks for it.
- Health (`healthy`, `stable`, `degraded`, `unknown`) breaks ties. Do not skip a fitting endpoint because health is `unknown`. Outages are hidden unless `includeUnavailable` is true.
- Alternatives under a card are the same endpoint at another price. Inspect the version you pick. Prefer the cheapest version whose limits fit the job.

## Input shape

Inspect shows where each parameter goes. Pass body fields in `input`. Pass `queryParams` and `pathParams` when the schema has them. A flat `input` object is still treated as the body, so older calls keep working.

## Billing Models — Pick the Right One

- **Per-call:** Flat fee per execution (best for rich bulk queries where you want many rows).
- **Per-result:** Fee per item returned, sometimes with a small base fee (best for small targeted lookups—always cap `limit`!). A limit on an array field is often per query, not per call.
- **Free tiers / promotions:** Several endpoints cost `$0` or a temporary lower price, with tighter rate limits. Use them for a handful of calls. Switch to the regular endpoint for bulk work, or when the offer is rate limited and inspect names the regular endpoint.

## Budget Caps, Errors & Disputes

- **Hard caps:** Every `reachRun` takes `maxCostUsd` (default $0.50, max $5). If the owner's price is above it, or the shared included credit cannot cover it, the run is refused with `refused: true` and nothing is charged. Surface that cleanly to the owner. Do not work around the cap, for example by splitting one run into several.
- **Check the result:** Read `outcome`. `SUCCEEDED` means the provider answered without an error. `COMPLETED` with a provider 4xx or 5xx is a failed result and is not billed. An empty success means try another discover match before leaving the value blank.
- **Pending runs:** `reachRun` waits briefly. If it is still going, poll `reachRunStatus`. Do not start the same run again. The credit hold stays open until the run finishes.
- **Lost responses:** Repeat `reachRun` with the same `idempotencyKey`, or find the run with `reachListRuns`. A replay with that key returns the same run and does not charge again.
- **Provider errors aren't billed:** If an upstream provider fails, don't retry in a tight loop; switch deliberately or escalate.
- **Stop & dispute:** Stop a long run with `reachStopRun` only when `stoppable` is true. Broken or useless outputs should be flagged to the owner, who can raise them with the provider.
- **Large outputs:** Pull only the fields the task needs and summarize them. Use `reachRunStatus` with `output: "slice"` when the first answer was cut. Do not paste raw dumps into the reply.
- **Credit top-ups:** Never attempt to add funds. If credit runs out, tell the owner.
- **Hints:** When a reply includes `hints`, read them before the next call.
