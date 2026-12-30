# Agent notes

This repository is the Yed app. Start with [README.md](README.md) and [docs/README.md](docs/README.md).

- Decisions, approval modes, skill routing, and event triage: [docs/decisions.md](docs/decisions.md)
- Durable chat and step budgets: [docs/agent-execution.md](docs/agent-execution.md)
- Skills source lives in `.yed/skills/`. Rebuild `lib/skills/generated.ts` and `lib/skills/bodies.json` after edits.
- Update docs in the same change as the feature. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Do not commit secrets. Use `.env.example` as the env checklist.
