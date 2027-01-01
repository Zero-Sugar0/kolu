# Skills

Skills are step-by-step playbooks the agent loads when a task needs them. They are runtime content for the model. Developer docs for the loader live here.

## Source and build

Source: [`.yed/skills/<name>/`](../.yed/skills/). Each skill has `SKILL.md` and optional `references/`, `examples/`, `assets/`, or `scripts/`.

Build:

```bash
pnpm exec tsx scripts/build-skills.ts
```

That command checks every skill and writes [`lib/skills/generated.ts`](../lib/skills/generated.ts) plus [`lib/skills/bodies.json`](../lib/skills/bodies.json). The generated module is an index: name, description, always-on flag, tools, and resource paths. Bodies and resource text live in `bodies.json`, which is read from disk at runtime and is not compiled into function JavaScript. Reading `.yed/skills` directly made Next.js trace the whole project, so the build writes this JSON instead. Commit both generated files. Do not edit them by hand. Drift is tested in `lib/skills/build.test.ts`.

Parser rules ([`lib/skills/parse.ts`](../lib/skills/parse.ts), [`lib/skills/build.ts`](../lib/skills/build.ts)):

- Frontmatter: `name`, `description`, optional `always: true`, optional `tools` as a comma-separated line or a YAML list
- Folder name must match `name`
- Body at most 500 lines
- Description at most 1,024 characters
- Resource files at most 50,000 bytes

## Runtime

[`lib/skills/catalog.ts`](../lib/skills/catalog.ts) loads the generated index. [`lib/skills/load.ts`](../lib/skills/load.ts) reads `lib/skills/bodies.json` when a body or resource is needed, and caches it in memory for the life of the instance. `next.config.ts` traces that JSON into the functions that load skills. Railway `next start` reads the same file from the checkout. Durable event turns load the always-on instructions in a workflow step, because workflow functions cannot use Node filesystem modules.

- Always-on skills are inlined in every prompt. If a body cannot be read, that skill is omitted and chat continues.
- Other skills are listed by name and description only as needed. The agent uses `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`.
- A missing or unreadable body returns an error from `load_skill` and does not throw. Jev pre-load skips a skill whose body cannot be read.
- Loading a skill is optional. The doctrine, yed-core, and the skill catalog all say the same thing. [`withSkillGate`](../lib/skills/gate.ts) still remembers a successful `load_skill`, and it never refuses another tool because a skill is missing.
- If no skill matches, the agent may use professional judgment.
- Jev can pick a business category and then a skill when decisions are on. Jev sees only the skill name and short description, plus category names. The full skill body is loaded only after that pick.
- If Jev is on and times out or is uncertain, keyword search is the fallback. If `DECISIONS_ENABLED` is off, routing does not run and tools still run.
- Guests keep `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`.
- Resource paths must stay inside the skill's own folders.
- Skill names may start with a digit, so packs such as `1password` load.

The catalog currently holds 413 skills, including the `documents` skill for PDF, Word and spreadsheet creation, the `business-operations` skill with three playbook references, the loadable `composio-apps` guide for discovering Composio actions at runtime, and the example and handoff references on the ten core app skills (Gmail, Google Calendar, Notion, Stripe, HubSpot, Slack, Outlook, Google Sheets, QuickBooks, Asana). Stripe, Slack, and Outlook also have `references/actions.md` tables of confirmed Composio slugs, with ask-first markers on destructive or outward-facing actions: the original 205 plus 200 from the batch-2 pack, plus the always-on `memory` skill and the loadable Workbook skills `tasks-and-plans`, `calendar-and-reminders`, `knowledge-base`, and `follow-ups`. There were no folder-name overlaps. `yed-core` and `memory` are always loaded. The Workbook skills stay loadable so every prompt does not carry them.

When decisions are on, Jev may also pre-load one skill body into the instructions. See [decisions.md](decisions.md).

## Mission operator skill

Missions use a separate skill at [`lib/missions/skills/mission-operator/`](../lib/missions/skills/mission-operator/). It is read from disk and is **not** part of the `.yed/skills` build. `next.config.ts` traces those files into `/api/workflows/missions`.

## What not to change here

Do not rewrite `.yed/skills` playbooks as part of a documentation pass. Change a skill when the agent's procedure should change, then rebuild the catalog.

`skills-lock.json` pins an external Composio skill used by coding agents. It is not the Yed skill corpus.
