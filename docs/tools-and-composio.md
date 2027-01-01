# Tools and Composio

## Tool registry and pool

Signed-in chat builds tools in [`lib/ai/chat-tools.ts`](../lib/ai/chat-tools.ts). The model does not receive every schema on every step. [`lib/ai/tool-pool.ts`](../lib/ai/tool-pool.ts) keeps always-on tools plus recently loaded tools, capped at 120 active tools.

`findTools` searches by keyword or exact name. Skill tools `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource` are always on.

Guests can use document tools and `getWeather` only.

## Chat approvals

When decisions are off, purchases, outbound calls, and memory deletion wait for the owner. When decisions are on, payments, deletions, phone calls, meeting joins, and outbound sends follow the owner's approval mode. Memory deletion always asks. Timers, memory writes, documents, catalog calls, and Composio search or schema lookups run without an Allow card. The chat approval check also sends the current user request to Jev:

- `chusky_buy` when `confirm === true`
- `chusky_pay_arm`
- `chusky_pay_confirm_order`
- `callPlace` (30-minute approval window in `lib/ai/tool-approvals.ts`)

See [decisions.md](decisions.md).

## Composio

Yed uses Composio Platform (`@composio/core`, `@composio/vercel`) so each business can connect its own apps.

| Piece | Path |
| --- | --- |
| Agent tools | `lib/ai/tools/apps.ts` |
| Apps UI and service | `lib/apps.ts` |
| Triggers and webhook URL | `lib/app-events.ts` |
| Error taxonomy | `lib/composio/errors.ts` |
| Write verification | `lib/composio/verify-write.ts` |
| Webhook | `app/api/webhooks/composio` |

Set `COMPOSIO_API_KEY`. Leave it empty to turn apps tools off.

Research and approval classification load Composio tool tags such as `readOnlyHint` and `destructiveHint`, plus HTTP method when the tool metadata includes it. `destructiveHint` maps to a deletion. A missing `readOnlyHint` does not refuse a clear read when the method is not a write. A read-named action that metadata marks as a write is not treated as read-only. Hints are cached so a research batch stays fast after the first lookup. Read-only research does not ask for approval. Payments, deletions, and outbound sends still follow `User.approvalMode`.

The agent searches for an action instead of using a hand-written tool per app. To attach a file Yed made, the model passes the file handle in the tool's attachment field. [`stageComposioFiles`](../lib/composio/stage-files.ts) uploads the bytes with `composio.files.upload` immediately before the call. Details: [composio-files.md](composio-files.md). Guests do not get apps tools. `session.tools()` returns the session meta-tools (`COMPOSIO_SEARCH_TOOLS`, `COMPOSIO_MULTI_EXECUTE_TOOL`, and the rest), not `GMAIL_SEND_EMAIL`. Follow-up sends call `session.execute` through [`executeAppTool`](../lib/ai/tools/apps.ts), which still meters `app_call` and attaches write verification.

Error kinds: `oauth`, `rate-limit`, `transient`, `permission`, `malformed`, `quota`, `unknown`. Each result includes guidance and whether a retry is reasonable.

Triggers are verified, stored, and queued. See [events.md](events.md). `PUBLIC_API_BASE_URL` (or the Vercel production host) must be a public HTTPS origin so Composio can deliver webhooks.

The `.claude/skills/composio` and `.agents/skills/composio` trees are Cursor/Claude routing skills for working with Composio as a product. They are not the runtime wiring. `skills-lock.json` pins that external skill. App skills live in `.yed/skills`.

## Forge and Reach

Lead and enrichment departments spend catalog credit. Neither catalog is a separate subscription.

| Catalog | Enable | Default base |
| --- | --- | --- |
| Forge | `FORGE_API_KEY` | `https://treg.to` (`FORGE_BASE_URL`, optional `FORGE_ORG`) |
| Reach | `REACH_API_KEY` | `https://api.monid.ai` (`REACH_BASE_URL`) |

Forge tools: `lib/ai/tools/forge.ts`, `lib/ai/tools/forge-routed.ts`. Reach tools: `lib/ai/tools/reach.ts`. Research agents do not receive these tools. The typed routed tools are on chat, the agent toolkit, and mission and department pools when `FORGE_API_KEY` is set. They are not on the live meeting tool set.

Adyntel ad tools (`searchGoogleAds`, `searchTikTokAds`, `searchLinkedInAds`, `searchMetaAds`) do not offer `dailyFree`. Those catalog ids have no `:free` variant. The free Meta search is `searchMetaAdLibrary` (`treg.meta-ads.library.search`). The free LinkedIn ad search is `searchLinkedInAdLibrary` (`harvestapi.linkedin.ads.search`, a GET). `searchGoogleNews` stays the Google News tool; `searchNews` is the wider news search.

Forge talks to Treg at `FORGE_BASE_URL` (default `https://treg.to`) with `FORGE_API_KEY` and optional `FORGE_ORG`. Paid calls are tagged with `X-Treg-Meta: customer=<userId>`. Free calls (`dailyFree`, or a path/model suffix `:free`) omit that header, because Treg rejects tagged free calls. Catalog search and get show the owner price, twice Treg's charge (`FORGE_MARKUP = 2`). `maxCostUsd` is that owner price; the provider ceiling sent to Treg is half of it. An idempotent replay bills the original charge only when that call was not already billed. Slow jobs reserve on the first call and settle later from `GET /calls/{callId}` `charged_micro`. The poll worker posts one chat message per call id, so a QStash retry cannot write the result twice. `forgeCallResult` can page a stored answer, and `forgeResources` lists team provider objects without returning keys or wallet details.

Reach talks to `https://api.monid.ai` with `REACH_API_KEY`. Discover uses `POST /v1/discover/endpoints` and falls back to the older `POST /v1/discover` if that route is missing. A run sends composite input (`body`, `queryParams`, `pathParams`), a provider-side `maxCost`, and an idempotency key. Async runs are polled briefly, then `reachRunStatus` continues. A run that is still going keeps its catalog-credit hold until `reachRunStatus` or `reachStopRun` sees the terminal `cost`, then the owner is billed once at 2×. The same `runId` or `idempotencyKey` is never charged twice. `reachListRuns` finds a lost run and shows the owner's price and cost. `reachStopRun` stops a run only when the catalog marks it stoppable. The agent never sees the catalog wallet.

## Browser tools

[`lib/ai/tools/chuskybrowser/`](../lib/ai/tools/chuskybrowser/) wraps the chuskybrowser API. Enable with `CHUSKYBROWSER_API_KEY`. The package currently exposes 58 tools.

Yed binds the browser owner from the signed-in session (`runAsChuskyUser`). `CHUSKY_AGENT_USER_ID` is not read. Purchase tools wait for approval. Read-only inspection (`chusky_ax`, `chusky_actionables`, `chusky_table_rows`, `chusky_links`, `chusky_images`) is classified as research, like `chusky_snapshot`. Navigation (`chusky_back`, `chusky_forward`, `chusky_refresh`, `chusky_activate`) and interaction (`chusky_drag`, `chusky_mouse_wheel`, `chusky_press`) run as drafts, like `chusky_navigate` and `chusky_click`. Session-state tools (`chusky_init_script`, `chusky_export_storage_state`, `chusky_import_local_storage`) follow `chusky_evaluate` and `chusky_import_cookies`: they stay off the purchase-approval list and off the research list. The nested [README](../lib/ai/tools/chuskybrowser/README.md) is the upstream package guide; the Yed note at the top of that file overrides the standalone install steps.

## Computer tools

Sandbox and desktop tools live in `lib/ai/tools/sandbox.ts` and `lib/ai/tools/computer.ts`. Provider setup is in the root README.

## Tests

```bash
pnpm test:tools
pnpm test:composio
pnpm test:computer
```
