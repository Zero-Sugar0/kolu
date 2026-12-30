# chuskybrowser tools for the Vercel AI SDK

> **Yed wiring.** In this repository the tools are already installed under `lib/ai/tools/chuskybrowser/`. Enable them with `CHUSKYBROWSER_API_KEY`. The signed-in user is bound per request with `runAsChuskyUser`; `CHUSKY_AGENT_USER_ID` is not read. The app uses AI SDK 7. Purchase tools wait for approval unless the owner's decisions approval mode lifts that wait. See [docs/tools-and-composio.md](../../../../docs/tools-and-composio.md) and [docs/decisions.md](../../../../docs/decisions.md). The rest of this file is the upstream package guide.

This package gives an AI SDK agent 58 browser tools. Each tool maps to one chuskybrowser API route. You pass them to `generateText` or `streamText`, and the model can open tabs, read pages, click, type, sign in through a human handoff, and buy with a card.

Read this whole file before you give the tools to an agent. The purchase tools spend real money.

## 1. Requirements

- Node.js 18 or newer
- `ai` 5.x and `zod` 3.25.76 or newer (or zod 4)
- A chuskybrowser customer key (`cb_live_...`)

## 2. Install

1. Copy this folder into your project, for example as `src/chuskybrowser/`.
2. Install the dependencies in the project:

   ```bash
   npm install ai zod
   ```

3. Check that the folder typechecks:

   ```bash
   npx tsc --noEmit -p path/to/chuskybrowser/tsconfig.json
   ```

## 3. Configure environment variables

Set these on the server that runs the agent. Use `.env.example` as the template.

| Variable | Required | What it does |
|---|---|---|
| `CHUSKYBROWSER_API_KEY` | yes | Your `cb_live_...` key. Sent as `Authorization: Bearer` on every request. |
| `CHUSKY_AGENT_USER_ID` | yes | The chuskybrowser session owner. Tabs, cookies and cards belong to this ID. |
| `CHUSKYBROWSER_BASE_URL` | no | Defaults to `https://chuskybrowser.up.railway.app/v1`. |
| `CHUSKY_SESSION_KEY` | no | Groups tabs into one session. Defaults to `default`. |

Do not put the key in client code, prompts, logs or tool results. The runtime reads it from `process.env` and never returns it.

## 4. Use the tools

```ts
import { generateText, stepCountIs } from "ai";
import { chuskyTools } from "./chuskybrowser";

const { text } = await generateText({
  model, // any AI SDK model, for example openai("gpt-4o")
  tools: chuskyTools,
  stopWhen: stepCountIs(20), // always cap the number of steps
  prompt: "Open example.com and tell me the heading.",
});
```

`examples/agent.ts` has a complete version with a system prompt. Use `streamText` the same way if you stream responses.

Typical flow the model should follow:

1. `chusky_create_tab` with a URL. Keep the returned `tabId`.
2. `chusky_snapshot` to read the page and its element refs.
3. `chusky_click`, `chusky_type`, `chusky_scroll`, `chusky_navigate` to act.
4. `chusky_page_state` after each step. If it reports a sign-in, a code or a captcha, call `chusky_handoff_start` and send the user the link from `chusky_viewer_link`.
5. `chusky_close_tab` when done.

## 5. Tools

Every tool name starts with `chusky_`. Input schemas are in each file under `tools/`.

| Group | Tools |
|---|---|
| Tabs | `chusky_create_tab`, `chusky_list_tabs`, `chusky_navigate`, `chusky_close_tab`, `chusky_page_state`, `chusky_activate`, `chusky_back`, `chusky_forward`, `chusky_refresh` |
| Reading | `chusky_snapshot`, `chusky_extract`, `chusky_screenshot`, `chusky_evaluate`, `chusky_ax`, `chusky_actionables`, `chusky_table_rows`, `chusky_links`, `chusky_images` |
| Acting | `chusky_click`, `chusky_type`, `chusky_select`, `chusky_scroll`, `chusky_upload`, `chusky_wait`, `chusky_viewport`, `chusky_dismiss_overlays`, `chusky_drag`, `chusky_mouse_wheel`, `chusky_press`, `chusky_init_script` |
| Sign-in and handoff | `chusky_vault_list_logins`, `chusky_vault_fill_login`, `chusky_vault_delete_login`, `chusky_handoff_start`, `chusky_handoff_release`, `chusky_checkpoint`, `chusky_viewer_link` |
| Sessions and cookies | `chusky_import_cookies`, `chusky_session_status`, `chusky_list_downloads`, `chusky_list_traces`, `chusky_trace_replay_link`, `chusky_export_storage_state`, `chusky_import_local_storage` |
| Network | `chusky_proxy_set`, `chusky_proxy_usage` |
| Cards and presets | `chusky_card_enrol`, `chusky_card_placeholder`, `chusky_cards`, `chusky_presets`, `chusky_preset_set`, `chusky_preset_attach` |
| Purchases | `chusky_merchants`, `chusky_buy`, `chusky_pay_arm`, `chusky_pay_status`, `chusky_pay_disarm`, `chusky_pay_confirm_order` |

All tools are also exported by name from `chuskybrowser/index.ts` if you want a subset. For example, leave out the purchase tools for an agent that only browses.

## 6. Rules you must enforce in your app

1. **Set the user ID on the server.** `userId` is not a tool input on purpose. Set `CHUSKY_AGENT_USER_ID` per request from your authenticated session. If the model could choose it, it could reach another customer's tabs, cookies and cards with your key.
2. **Require approval before buying.** `chusky_buy` with `confirm: true` and `chusky_pay_confirm_order` place real orders on the account's cards. The server caps each purchase at $100, but the agent can still spend up to that on every order. Before executing these, show the user the merchant, amount and card, and wait for an explicit yes.
3. **Send viewer links to one user only.** `chusky_viewer_link` returns a short-lived link for one tab. Send it only to the user who needs to act. Never log it.
4. **Never ask for passwords in chat.** The agent should hand off to the user with `chusky_handoff_start` instead.
5. **Cap the loop.** Use `stopWhen: stepCountIs(n)`.

## 7. Results

- `chusky_snapshot` returns page text and element refs as JSON. Large pages are returned in full, so keep snapshots within your model's context budget.
- `chusky_screenshot` returns `{ mimeType, data }`, where `data` is base64. Pass it to a vision-capable model or save it.
- Most other tools return the server's JSON.

## 8. Errors

Errors are thrown with the HTTP status and the server's message. The key is never included.

| Message | Meaning | What to do |
|---|---|---|
| `401` | Key missing or wrong | Check `CHUSKYBROWSER_API_KEY`. Use the key for this environment. |
| `404` | Tab not found, closed, or owned by another user ID | Open a new tab. Check `CHUSKY_AGENT_USER_ID`. |
| `409` with `human_in_control` | A person holds the tab | Wait for them. Do not retry in a loop. |
| `409` with `handoff_not_active` | Viewer link requested with no handoff active | Call `chusky_handoff_start` first. |
| `503` or `NS_ERROR_NET_RESET` | The site reset the connection, often because the server's IP is blocked | Tell the user. Do not retry the same URL in a loop. |
| `CHUSKYBROWSER_API_KEY is not set` | Environment variable missing | Set it on the server. |
| `CHUSKY_AGENT_USER_ID is not set` | Environment variable missing | Set it, or set it per request. |

## 9. Keeping the tools in sync

The tool list, descriptions and input schemas come from `mcp/lib/tool-contracts.mjs` in the chuskybrowser repository. `lib/chusky.ts` holds the routes. When the API changes:

1. Update the route in `lib/chusky.ts` to match the contract.
2. Regenerate the tool files from the contract, or edit them by hand.
3. Run `npm run typecheck`.
4. Run an agent against a test key on a test account, and check each changed tool.

## 10. Before going live

- [ ] Environment variables are set on the server, and the key is the live one for this environment.
- [ ] `CHUSKY_AGENT_USER_ID` comes from the authenticated session, not from the model.
- [ ] Purchase tools have an approval step, or are removed from the agent.
- [ ] `stopWhen` is set.
- [ ] You tested: open a tab, read it, close it; then a handoff and a viewer link on a test account.
