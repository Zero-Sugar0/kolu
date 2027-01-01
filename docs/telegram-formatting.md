# Telegram formatting

Start here if a Telegram mission update, reminder, reply, approval card, or file caption shows raw `**bold**`, backticks, Markdown links, or `-` bullets.

## Where to start

| Area | Code |
| --- | --- |
| Markdown to Telegram HTML | `lib/channels/telegram-html.ts` |
| Bot API send and edit | `lib/channels/telegram-send.ts` |
| Chat SDK webhook bot | `lib/channels/bot.ts` |
| Owner and mission notices | `lib/channels/owner-notify.ts`, `lib/missions/notify.ts` |

## What this change built

PR #505 sent `{ markdown }` through Chat SDK 4.45.0. That path used `sendRichMessage` and a MarkdownV2 fallback. Live mission updates still showed raw Markdown. Mission cycles can also run on the optional Railway worker, which keeps serving old code until that worker is redeployed.

Chat SDK still owns Telegram webhooks and the other channels. Every outbound Telegram send and edit now goes through one parser-based formatter and thin Bot API calls with `parse_mode: "HTML"`.

## How it works

1. `parseMarkdown` from the Chat SDK (remark-parse + GFM) builds an mdast tree.
2. The tree is rendered as Telegram HTML: `<b>`, `<i>`, `<s>`, `<code>`, `<pre>`, `<a>`, `<blockquote>`. Headings become bold. Lists become `•` lines with nesting. Tables become a `<pre>` block.
3. Only `http`, `https`, `tg`, and `mailto` links are kept. Text is escaped for `<`, `>`, and `&`.
4. Long messages split near 3,800 characters on block boundaries, closing and reopening tags.
5. A 400 `can't parse entities` response is retried once as stripped plain text. Timeouts and 429 responses are not retried.
6. Approval inline buttons, topic `message_thread_id`, business connections, reply-to, and file captions (1,024 character limit) stay on the same path.
7. Owner notices are truncated on a word or line boundary before formatting, so a cut cannot land inside a tag.

`installTelegramHtmlOutbound` in `lib/channels/bot.ts` replaces the Telegram adapter's `postMessage`, `editMessage`, and `reply`. Mission start and cycle notices, `notifyOwnerNow`, reminders, voice notices, event replies, normal channel replies, approval cards, approval decisions, file captions, and pairing or error replies all post through that adapter or `postChannelUpdate`.

## Railway worker

Mission workflows run on `QSTASH_WORKER_BASE_URL` when that split is on. Redeploy the Railway worker with this same commit after Vercel deploys. Until then the worker can still send unformatted Telegram text.

## Live check

This environment had no `TELEGRAM_BOT_TOKEN` or test chat, so no live message was sent.

When those are available, send one formatted message that includes bold, a link, inline code, and a bullet, then confirm Telegram renders them. Also send one approval card and confirm Approve and Decline still work.

## Tests

```bash
pnpm test:channels
```
