# Memory view, mission fixes, State of Yed, and the public site

This page is the developer guide for the batch that added a rendered memory-file view, two mission bugs, a compact State of Yed prompt block, and the public use-case pages. Start with [README.md](../README.md), then the area you are changing.

## Where to start

| Area | Code |
| --- | --- |
| Memory file view | `components/workbook/memory-files-panel.tsx` |
| Memory file API | `app/api/workbook/memory-files/[name]/route.ts` |
| Stale mission reads | `lib/missions/action-replay.ts`, `lib/missions/planner.ts` |
| Terminal completion | `lib/missions/completion-guard.ts`, `lib/missions/steps.ts`, `lib/missions/workflow.ts` |
| State of Yed | `lib/ai/state-of-yed-format.ts`, `lib/ai/state-of-yed.ts`, `lib/ai/agent-context.ts` |
| Public use cases | `lib/site/use-cases.ts`, `app/(site)/use-cases/` |
| Capabilities page | `components/landing/product-page.tsx` |

No migration was added. The default model stays `openai/gpt-6-luna`.

## Memory file view

### What was built

The Workbook Memory tab opens a file as rendered Markdown: headings, bold, lists, GFM tables, links, and code. It uses the same `MessageResponse` renderer as chat, so the type and table styles match. Tables scroll sideways on a narrow screen.

### How it works

1. Opening a file loads `GET /api/workbook/memory-files/[name]` and shows the rendered view.
2. **Edit** switches to the existing textarea, description field, Save, and Cancel.
3. **Save** uses the same `PATCH` route and validation as before, then returns to the rendered view.
4. **Cancel** restores the last saved text and description.
5. **Delete** still asks for a second click. Default files still cannot be deleted.
6. An empty file shows a short empty state with Edit.

## Stale `readMemoryFile` after a write

### Root cause

`getMemoryFile` reads the database directly. The stale result came from the mission cycle action log. `planCycle` keyed every tool call, including reads, by mission, cycle, tool name, and arguments. A later `readMemoryFile` with the same name in that cycle replayed the first result. `searchMemoryFiles` used a different argument, so it saw the new content.

### How it works now

`shouldReplayMissionAction` returns false for research and other read tools. Those calls run again and see the latest row. Writes and `notifyOwner` still replay from `MissionActionLog`, so a crash retry does not send twice.

Test: `lib/missions/stale-read.test.ts` writes a file, records the old read in the action log, writes again, and checks that a fresh `getMemoryFile` returns the new content while the log still holds the old read.

## Mission continued after Done

### Root cause

`missionDone` set a local `done` flag. It did not change the stored status, and `generateText` kept going. The tool gate only refused work when the database status was already terminal, so the model could keep calling tools and `notifyOwner` after it had marked the goal done. A later finish step then sent the completion notice. A duplicate cycle delivery could also notify again.

### How it works now

- After `missionDone` succeeds, the cycle stops (`stopWhen`) and every later tool returns that the mission has ended.
- `runCycleStep` returns immediately when the stored status is already terminal.
- The cycle summary notice is skipped when the cycle is done. `finish` sends one `Mission finished.` notice.
- A second finish notice is dropped if that notice is already on the timeline.
- A reload that finds a terminal status returns instead of looping.

Test: `lib/missions/terminal-cycle.test.ts`.

## State of Yed

### What was built

A compact block, kept well under 150 tokens, with:

- the owner's `User.approvalMode` and a one-line meaning taken from the real gate: research, reading, and notifying the owner run freely; payments, deletions, calls, meeting joins, and outbound sends follow the mode
- connected app names only
- counts of open tasks, plans, and missions
- credits left for the current period, as a percent

### How it works

`formatStateOfYed` is pure. `loadStateOfYed` loads each part on its own and omits a part that fails. The result is cached in process for 20 seconds. `loadAgentContextParts` appends the block to the stable context, so chat, channels, missions, recipes, timers, the daily check, and autopilot all receive it.

Tests: `lib/ai/state-of-yed-format.test.ts`.

## Public site

### Homepage

`ScrollEnter` uses `IntersectionObserver` and the existing `yed-enter` motion, once per `[data-enter]` section. Content stays visible without JavaScript. `prefers-reduced-motion` skips the wait and the animation. Business and scenario sections now include photographs in the same warm desk style as the hero.

### Capabilities

`/product` describes the operating loop, the systems Yed runs on, and the business outcomes. The recipe count comes from `RECIPE_COUNT` in `lib/site/use-cases.ts` and must match `RECIPES.length`.

### Use cases

`/use-cases` lists ten businesses. `/use-cases/[slug]` is statically generated. Copy lives in `lib/site/use-cases.ts`. To add a business, append one object with a unique slug, an existing accent from `lib/ui/accents.ts`, a photo under `public/use-cases/`, and only features that exist in the code. Mention the US and Canada phone limit when the page talks about the phone line.

The footer and the Product nav link to `/use-cases`. `/use-cases` is a public page in `lib/auth/public-pages.ts`.

## Checks

```bash
pnpm check
pnpm exec tsc --noEmit
pnpm test:missions
pnpm test:agent-context
pnpm exec tsx --test lib/site/use-cases.test.ts
```
