# Design system

This is the developer guide for Yed's shared UI. Start here when you change layout, color, motion, loading, or public-site chrome. The product UI stays mostly neutral: warm alabaster and obsidian surfaces, with accent tints only for status and a few secondary actions.

## Where to start

| Area | Code |
| --- | --- |
| Accent recipe | `lib/ui/accents.ts`, originally from `components/agents/library-cards.tsx` |
| Page width and H1 | `components/app/app-page-shell.tsx` |
| Route skeletons | `components/app/app-page-skeleton.tsx` and `loading.tsx` next to each sidebar route |
| Brand mark | `components/brand/brand-mark.tsx` (inline SVG, `currentColor`) |
| Public header and theme | `components/landing/site-header.tsx`, `components/landing/theme-toggle.tsx` |
| Homepage scroll entrance | `components/landing/scroll-enter.tsx` (`yed-enter`, once per section) |
| Use-case tints | `lib/site/use-cases.ts` uses existing `accentBadge` hues only |
| Tokens, focus, reduced motion | `app/globals.css` |
| Public editorial CSS | `app/(site)/yed-site.css` |

Do not add new palette colors. Reuse the existing Tailwind hues already in the template cards.

## What was built

- Shared accent tokens (`ACCENT_STYLES`, `PILL_TONES`) extracted from the agent library cards.
- `AppPageShell` widths: `max-w-5xl` for operational workspaces, `max-w-3xl` for Usage, Settings, and Team.
- One app H1 scale: `text-2xl font-semibold tracking-[-0.025em]`.
- Route-level `loading.tsx` files and a non-blank Suspense fallback in the chat, calls, and operations shells.
- Keyboard focus rings, unified overlay scrims, and `prefers-reduced-motion` fallbacks.
- Chat greeting, suggestion chips, composer border, and sidebar logo polish.
- Homepage pricing keeps the original single Starter card.
- Workbook Activity and Settings Audit resolve the toolkit from the trigger or tool slug and render the same `AppLogoRow` marks the chat chips use.
- Workbook calendar reminders collapse by source, show the latest status, and page long lists.
- One chat-credits card on Usage, with the duplicate chat bar removed from the allowance list.
- Public theme toggle, mobile menu, tablet pricing and login layouts, Contact select, and proxy exclusions for static brand assets.

## How it works

### Tokens and color

`:root` and `.dark` in `app/globals.css` keep the existing surfaces:

- Light: background `#f4f3ef`, card `#faf9f6`, foreground `#18181b`
- Dark: background `#18181b`, card `#202024`, foreground `#f4f3ef`

Accent classes live in `lib/ui/accents.ts`. The recipe is the same 10% fill / 20% ring already used on template rows:

```ts
badge: "bg-indigo-500/10 text-indigo-800 ring-indigo-500/20 dark:text-indigo-300"
button: "border-indigo-500/20 text-indigo-800 hover:bg-indigo-500/10 dark:text-indigo-300"
```

Use accents only for semantic cues:

| Role | Hue | Typical use |
| --- | --- | --- |
| Agent / suggested action | indigo | Greeting chips, AI next steps |
| Healthy / connected / live | emerald | Connected apps, live calls, completed work |
| Approval / 80% allowance | amber | Pending approvals, follow-ups waiting, 80% usage |
| Error / 100% cap / opt-out | rose | Failed steps, credit cap, destructive status |
| Calls / meetings / calendar | sky | Active meetings, upcoming calendar work |
| Missions / automations | violet | Running missions, kanban "in progress" |

About 90% of each screen stays on neutral surfaces.

### Accent recipe in the agent library

`components/agents/library-cards.tsx` now imports `ACCENT_STYLES` and `PILL_TONES` from `lib/ui/accents.ts`. Template rows and the Use button keep the same classes.

### Layout primitive and page widths

`AppPageShell` sets padding `px-4 py-5 sm:px-6 sm:py-6` and one of two widths:

- `workspace` (`max-w-5xl`): Calls, Meetings, Missions, Workbook, Apps, Operations
- `form` (`max-w-3xl`): Usage, Settings, Team

`AppPageHeader` pairs `SidebarToggle` with the shared H1. Calls, Meetings, Missions, Workbook, Apps, Operations, Usage, Settings, and Team render through `AppPageShell` rather than copying its classes.

### Breakpoints

| Width | Target |
| --- | --- |
| 390px | Public header uses a Sheet menu. Chat suggestions stay on one horizontal snap row with a right-edge fade. Chip labels stay whole and scroll into view, and each chip shows its app logos once. Home hero shows one compact status pill. |
| 820px | Pricing uses two columns. Login shows the split showcase from `md`. |
| 1024px | Pricing uses three columns. App shells keep `px-4` / `sm:px-6`. |
| 1440px | Workspaces stay `max-w-5xl`; forms stay `max-w-3xl`. |

### Motion and transitions

Existing easing tokens:

- `--ease-spring`: `cubic-bezier(0.22, 1, 0.36, 1)`
- `--ease-smooth`: `cubic-bezier(0.4, 0, 0.2, 1)`

Hover and focus on cards use `duration-150`. Dialog, AlertDialog, Sheet, and Drawer overlays use `bg-black/60` with backdrop blur, 200ms enter, and 150ms exit.

`app/globals.css` short-circuits animation and transition durations when `prefers-reduced-motion: reduce`. Chat greeting and suggestion motion also read Framer Motion's `useReducedMotion`.

### Skeleton pattern

`AppPageSkeleton` draws a header block and a stack of rounded cards. Each primary sidebar route has a `loading.tsx` that renders it. Inline waits on Calls, mission detail, and autopilot leads use `InlineListSkeleton` instead of raw "Loading…" text. The chat, calls, and operations layouts use `AppShellFallback` so a route change does not flash an empty `h-dvh` pane.

### Focus

Interactive controls keep a visible keyboard ring: `ring-2` equivalent using `--ring` at 40% with a background offset. The chat composer keeps a single soft border at rest. First paint focuses the textarea without a visible ring; the same ring appears only when the composer matches `:focus-visible`, without a second inner border.

### Brand mark

The sidebar, public header, footer, pricing note, final CTA, and auth pages render `BrandMark`, an inline SVG that follows `currentColor`. Loading the mark through `next/image` cannot inherit color, so the component inlines the paths. Inverted panels set the mark to alabaster.

### Usage credits

`ChatCredits` is the only chat-credit surface. It shows used, remaining, projected pace, and the model-tier costs. When usage reaches 80% the warning shows the actual share, such as 82%; at 100% it says the credits are used up. Allowance alerts on the same page use that same share. `UsageSummary` omits the `chat` bar so the same allowance is not drawn twice in opposite directions. Bars and alerts use amber at 80% and rose at 100%. Status pills on Calls, Missions, Apps, Workbook, and the chat greeting use `AccentPill`. If Composio does not return a toolkit logo, chips fall back to `https://logos.composio.dev/api/{slug}`.

## Checks

```bash
pnpm check
pnpm exec tsc --noEmit
pnpm test:voice
pnpm test:billing
```
