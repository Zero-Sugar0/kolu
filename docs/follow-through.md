# Follow-through after meetings and calls

When a meeting or phone call ends, Yed runs one shared follow-up pipeline in [`lib/followups`](../lib/followups). The unique key is `meeting:<id>` or `call:<id>`, so the same interaction is queued only once.

## Ending paths

[`finalizeInteraction`](../lib/followups/finalize.ts) is the only closer. Recall `bot.done` and `bot.fatal` (when transcript lines exist), the Twilio status callback, and the voice bridge `endCall` all call it. Whichever signal arrives first queues the follow-up. A later transcript backfill that recovers an empty meeting also queues it.

The worker is `POST /api/agent/followup`. It waits a few minutes so the transcript can settle. See [background-work.md](background-work.md).

## What the plan contains

One structured call on the unattended model reads:

- meeting purpose and private instructions
- the assigned agent's brief
- the full call brief (`mustSay`, `mustCollect`, `endWhen`)
- meeting chat, call messages, and the live action log
- participants
- tasks already created during the interaction

The result stores a summary, decisions, commitments, and an outcome (`achieved`, `partial`, `not_achieved`, or `unknown`) on `InteractionFollowup`. Commitments live in `InteractionCommitment` with assignee, due date, evidence, and linked task, mission, approval, or calendar ids. Chase counters are present for a later phase and stay unused here.

Private instructions are used to judge the goal. They are not copied into the summary or drafts.

Long transcripts are summarized in earlier chunks and merged with the tail, instead of keeping only the last 30,000 characters.

## Execution

- Owner and teammate work becomes a task, with the stated name written to `Task.assignee`.
- Immediate Yed work becomes one one-cycle mission for the whole interaction.
- Multi-day work becomes one tracking mission.
- Calendar items get a reminder at the start time when that time is still ahead.
- Outside contact becomes an approval that shows the recipient and draft. Approving it creates an owner task to send the follow-up. Automatic sending is a later phase.
- Missions started from an interaction hold outside messages for approval (`holdExternalSends`), including when decisions are enabled.

Each created object uses a unique key `<interaction>:<step>`.

## Owner notice

The owner gets one digest: which meeting or call, the goal result, decisions, who owns what, and a link to Follow-ups. End-of-call notices and per-mission "Started…" notices are suppressed for that work. If the hourly notice limit is hit, the digest is deferred instead of burning a job attempt.

## Reliability

A step that throws is unmarked and retried. Enqueue failures are stored on the follow-up and as a background failure. The hourly mission watchdog tick also runs [`sweepFollowups`](../lib/followups/sweep.ts): ended interactions with no follow-up, failed enqueues, stale running jobs, and missing transcripts. Failed follow-ups have a Retry action on the Follow-ups tab. If the plan is not entitled or the transcript is empty, the reason is stored and shown. A finished meeting with no transcript is recorded as waiting, scheduled immediately, retried by the sweep, and closed with "No transcript captured" if nothing arrives. The sweep pages through unrecovered rows and records a skip for completed calls with no conversation so they cannot starve later work. A completed call needs a follow-up when it has a duration, a transcript, or messages. The same check is used by finalize, the sweep, the Twilio status callback, the bridge, and the follow-up job. If a skipped call later gains that content, the skip is reopened once. Waiting-transcript recovery records `lastSweptAt` and leaves `updatedAt` alone, so a lost job can still be republished. Exhausted failures stay failed until the owner presses Retry.

Missions can read the source follow-up with `followupList`.

## Later phases

Phase 2 will draft a recap, keep verified contacts, and send approved messages through the owner's connected mail. Phase 3 will chase due commitments, write interaction notes to memory, and retry unanswered calls with the full brief.
