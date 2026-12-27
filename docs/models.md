# Models

The curated catalogue is [`lib/ai/models.ts`](../lib/ai/models.ts). Access is through the Vercel AI Gateway ([`lib/ai/providers.ts`](../lib/ai/providers.ts)).

## Defaults

| Constant | Value | Use |
| --- | --- | --- |
| `DEFAULT_CHAT_MODEL` | `openai/gpt-6-luna` | Production chat default |
| `FREE_CHAT_MODEL` | `nvidia/nemotron-3.5-lightning-free` | Titles and tests |
| `unattendedModelId()` | GPT-6 Luna unless `UNATTENDED_CHAT_MODEL` names a registry id | Events, recipes, timers, daily check, autopilot, channels |

`IS_DEMO=1` lists every gateway model and serves the app under `/demo`.

## Current catalogue

Each model needs a `tier` or chat refuses it. Tiers and credit costs are in [billing/chat-credits.md](billing/chat-credits.md).

| Id | Name | Tier |
| --- | --- | --- |
| `anthropic/claude-haiku-5.5` | Claude Haiku 5.5 | cheap |
| `anthropic/claude-opus-5.6` | Claude Opus 5.6 | premium |
| `anthropic/claude-opus-5.5` | Claude Opus 5.5 | premium |
| `anthropic/claude-sonnet-5.6` | Claude Sonnet 5.6 | mid |
| `anthropic/claude-sonnet-5.5` | Claude Sonnet 5.5 | mid |
| `deepseek/deepseek-v4.1-flash-1214-ultrafast` | DeepSeek V4.1 Flash Ultrafast | cheap |
| `deepseek/deepseek-v4.1-flash-1017` | DeepSeek V4.1 Flash | cheap |
| `google/gemini-4-argon` | Gemini 4 Argon | premium |
| `google/gemini-4-carbon` | Gemini 4 Carbon | premium |
| `google/gemini-4-neon` | Gemini 4 Neon | premium |
| `google/gemini-3.8-flash` | Gemini 3.8 Flash | mid |
| `google/gemini-4-hydrogen` | Gemini 4 Hydrogen | mid |
| `anthropic/claude-fable-5.2` | Claude Fable 5.2 | frontier |
| `nvidia/nemotron-3.5-super-vl` | Nemotron 3.5 Super VL | cheap |
| `google/gemini-helium` | Gemini Helium | mid |
| `openai/gpt-oss-120b` | GPT OSS 120B | cheap |
| `openai/gpt-oss-20b` | GPT OSS 20B | cheap |
| `openai/gpt-6-luna` | GPT-6 Luna | cheap |
| `openai/gpt-6.1-sol` | GPT-6.1 Sol | mid |
| `openai/gpt-6.2-astra` | GPT-6.2 Astra | frontier |
| `openai/gpt-6.2-sol` | GPT-6.2 Sol | mid |
| `openai/gpt-6.3-astra` | GPT-6.3 Astra | frontier |
| `spacexai/grok-4.6` | Grok 4.6 | mid |
| `spacexai/grok-4.7` | Grok 4.7 | mid |
| `moonshotai/kimi-k3.2-flash` | Kimi K3.2 Flash | cheap |
| `moonshotai/kimi-k3.1-pro` | Kimi K3.1 Pro | mid |
| `meta/muse-spark-1.3` | Muse Spark 1.3 | cheap |
| `mistral/mistral-large-4` | Mistral Large 4 | cheap |
| `nvidia/nemotron-3.5-lightning-free` | Nemotron 3.5 Lightning Free | cheap |

A model in this list can still fail if the upstream provider is unavailable.

## Plans and guests

Starter may use cheap and mid. Growth adds premium. Business adds frontier.

Guests may use only `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `spacexai/grok-4.6`, at 5 messages per hour. See [`lib/billing/access-rules.ts`](../lib/billing/access-rules.ts).

## Adding a model

1. Add an entry to `chatModels` with `id`, `name`, `provider`, `description`, and `tier`.
2. Leave `tier` out if the price is unknown. The model stays unusable until priced.
3. Run `pnpm test:billing` and the model default test in `lib/ai/models-default.test.ts`.

Decisions use a separate model id, `DECISION_MODEL`, default `typesafe-ai/jev-1.16.0`. That id is not a chat model. See [decisions.md](decisions.md).
