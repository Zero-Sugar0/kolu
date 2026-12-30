# Contributing

Read the [README](README.md) and the [documentation index](docs/README.md) before changing the app.

## Docs travel with the feature

Update documentation in the same change as the code.

- If you add a subsystem, add or extend a page under `docs/` and link it from `docs/README.md`.
- If you change behavior, env vars, commands, routes, or defaults, update the README and the matching guide.
- If a plan or old runbook is no longer current, mark it historical. Do not delete useful history without leaving a pointer.
- Do not put secrets in docs or in `.env.example`.

The decisions system is documented in [docs/decisions.md](docs/decisions.md). Agent execution is documented in [docs/agent-execution.md](docs/agent-execution.md).

## Checks

```bash
pnpm check
pnpm exec tsc --noEmit
```

Run the unit suite for the area you touched. CI lists the required commands in `.github/workflows/ci.yml`.

After editing `.yed/skills`, run:

```bash
pnpm exec tsx scripts/build-skills.ts
```

Commit the regenerated `lib/skills/generated.ts` and `lib/skills/bodies.json`. Do not hand-edit those files.
