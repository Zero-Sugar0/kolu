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
- Outside contact follows the owner's approval mode. `always_ask` waits. `approve_for_me` and `auto` can send to a verified contact without an extra ask. If neither mail app is connected, or the contact has only a phone number, the send becomes an owner task.
- Missions started from an interaction still mark `holdExternalSends`. Outside sends then follow hard limits and the owner's approval mode instead of an unconditional hold.

Each created object uses a unique key `<interaction>:<step>`.

## Owner notice

The owner gets one digest: which meeting or call, the goal result, decisions, who owns what, and a link to Follow-ups. The digest is stored under `followup-digest:<interaction>` so a retry cannot send it twice. End-of-call notices and per-mission "Started…" notices are suppressed for that work. If the hourly notice limit is hit, the digest is deferred instead of burning a job attempt.

## Reliability

A step that throws is unmarked and retried. Enqueue failures are stored on the follow-up and as a background failure. The hourly mission watchdog tick also runs [`sweepFollowups`](../lib/followups/sweep.ts): ended interactions with no follow-up, failed enqueues, stale running jobs, and missing transcripts. Failed follow-ups have a Retry action on the Follow-ups tab. If the plan is not entitled or there is no transcript, call messages, or meeting chat, the reason is stored and shown. A finished meeting with no transcript is recorded as waiting, scheduled immediately, retried by the sweep, and closed with "No transcript captured" if nothing arrives. The sweep pages through unrecovered rows and records a skip for completed calls with no conversation so they cannot starve later work. A completed call needs a follow-up when it has a duration, a transcript, or messages. The same check is used by finalize, the sweep, the Twilio status callback, the bridge, and the follow-up job. If a skipped call later gains that content, the skip is reopened once. Waiting-transcript recovery records `lastSweptAt` and leaves `updatedAt` alone, so a lost job can still be republished. Exhausted failures stay failed until the owner presses Retry.

If writing the memory note, scheduling commitment checks, or refreshing the loop fails after the plan is stored, the error is recorded on the follow-up and as a background failure. The hourly sweep reschedules missing chase timers for open commitments.

Missions can read the source follow-up with `followupList`.

## Recap, contacts, and sending

The same extraction call also drafts one plain recap for participants. Private owner instructions are scrubbed from that recap.

Contacts are one person per business. Emails are stored lowercased and phones as E.164 on `ContactIdentifier`. Yed also keeps follow-up `Contact` rows; it is not a full CRM. New contacts start unverified. They are marked verified only when the address comes from the call's actual number, an address the participant clearly stated as their own and confirmed, an exact calendar attendee name match, a saved owner mapping, an existing lead email, or the owner confirming an address. A Recall email and a Jev name match stay unverified suggestions until the participant or the owner confirms them. Existing contacts keep the verified flag they already have, including contacts created before this change while the column defaulted to verified. Those older rows may need owner confirmation if the address was never checked. A participant's own stated email takes precedence over join, calendar, or Recall emails. If the meeting roster is empty, invitees are not treated as attendees and the owner is asked to confirm. A matching autopilot lead is linked on `Contact.leadId` and is not copied. A name alone is never turned into an address. Recaps go only to people who attended and have a verified email, unless the owner confirms someone else. Unresolved participants appear in the digest and on Follow-ups as "no verified contact". Calendar attendee emails can be confirmed in one step for the matching participant. A confirmed name-to-email mapping is saved for later meetings. A decline applies to that meeting only.

A call still starts from the counterparty number. If that phone already belongs to a contact that has a verified email, or exactly one autopilot lead stores that E.164 phone on its profile and has an email, the email is attached to the same contact and the recap can go by mail. Follow-ups also lets the owner confirm an email for a phone-only call contact. Confirming an address after the follow-up has finished re-runs the missing steps for that interaction: it creates the recap approval when a verified email is now known, links each external commitment to the contact, and schedules chase checks. The same unique keys keep a second confirm from creating another approval or sending twice.

Approvals store the recipients, channel, exact subject and body, source key, chosen mailbox, and the Composio tool that will send. `session.tools()` only returns meta-tools, so the send runs through `session.execute` (`GMAIL_SEND_EMAIL` or `OUTLOOK_SEND_EMAIL`) with app-call metering and write verification. `GMAIL_SEND_EMAIL` uses `recipient_email`, `subject`, and `body`. `OUTLOOK_SEND_EMAIL` uses `to`, `subject`, and `body`. If both mail apps are connected, Settings stores the owner's mailbox preference (Gmail by default) and the approval card shows that mailbox. If the chosen mailbox is disconnected at send time, the send fails and becomes an owner task; Yed does not switch sender. When a mail app has more than one connected account, the send names the owner's chosen account (`session.execute(..., { account })`). If the account saved on the approval is disconnected before send, Yed falls back to the owner's current default or the only remaining account, records that account on the result, and updates the stored approval so the chat and channel cards show the account actually used. If no account can be chosen, the send fails with "Choose which Gmail/Outlook account to send from". The in-chat approval card shows the mailbox and account. Recipients come only from verified contacts: a matching verified address, or a name that matches exactly one verified contact. The send is claimed with `claimApprovalForSend` so it cannot go twice. A second caller that finds the row already `sending` leaves it alone. The hourly sweep marks a stale `sending` row unknown after ten minutes. An unknown result is not retried.

A call contact with only a phone number stays an owner task until a verified email is known. Yed has no SMS sender. WhatsApp in this repo is the owner's linked channel. Free-form WhatsApp needs a 24-hour customer window, and a template needs opt-in; neither is available for an arbitrary call contact.

Follow-up sends, including recaps, outside-contact drafts, and interaction-mission `send_followup` / `send_outreach`, follow `User.approvalMode`. `always_ask` waits for the owner. `approve_for_me` runs the approval gate with the draft, recipients, channel, and interaction context. The interaction key is not treated as an auth change when its UUID happens to contain `2fa`. `auto` sends to verified contacts after the safety check. Unverified addresses stay an owner task in every mode. Decisions off or shadow mode still ask. Ordinary chat, event, and channel sends use the same three modes. The Follow-ups view and digest record whether the owner or Yed approved the send, and why.

Follow-up approvals expire after 24 hours. The owner gets one reminder before expiry. An expired approval becomes an owner task.

## Commitment chasing

After a follow-up is dispatched, each open `InteractionCommitment` gets a pre-due check and an on-due check. The timer idempotency key is `<interaction>:<commitment>:<stage>`. Later hops, deferrals, and the next owner nudge update that same timer row. Waits longer than 7 days are chained, the same way calendar reminders are. Each check reads linked task, mission, calendar, and approval rows. A finished task or mission, or a cancelled calendar event, closes the commitment. A sent recap or chaser does not. A calendar event stays open after its start time until it is cancelled.

Owner, teammate, and Yed commitments remind the owner at most once every `OWNER_REMINDER_INTERVAL_HOURS` (4). The window is claimed on the commitment rows before the notice is sent, so two chase timers that fire together cannot both deliver that reminder. If delivery fails or the notice limit defers the message, the claimed window and nudge count are restored so the retry can send. Owner nudges fire only between 8 AM and 8 PM in `User.timeZone`, or `Africa/Accra` when none is set. A night check waits until 8 AM. Nudges stop when the commitment is done, cancelled, replied, or escalated, or after `MAX_OWNER_NUDGES` (6). The Workbook calendar shows one reminder per source, with the latest status, last-sent time, and nudge count. Old duplicate rows are grouped at display time. A commitment is linked to a contact only when the assignee is external. The single-contact fallback is used only when the assignee is empty or generic. Outside-party commitments draft a polite chaser to a verified contact. Sends follow `User.approvalMode` and the Phase 2 hard limits. A pending chaser does not increment `chaseCount` or schedule the next chase. Only a `sent` result counts. If the owner rejects a chaser, chasing that commitment stops and Yed does not ask again. If a chaser approval expires, Yed creates one owner task, marks the commitment `blocked`, and does not recreate the approval. If there is no verified email, or a hard limit returns an owner task, the commitment is marked `blocked` and the owner task is linked. Confirming a verified email later reopens a commitment that was blocked only for a missing email, then schedules the chase checks again. Do-not-contact, a rejected chaser, and an expired chaser stay blocked. After two sent chases (`+1` day, then `+3` days on the standard cadence) Yed waits the same cadence window again, then creates an owner task: "X hasn't delivered Y". The escalation task id is stored so finishing that task acknowledges the escalation. Undated items get an owner check-in after three business days. No deadline is invented. Chasers wait for weekday business hours in the owner's time zone, or `Africa/Accra` when none is set.

Routine checks are database-only. A chaser uses a template. The unattended model is not called for these checks.

## Stop on reply

`GMAIL_NEW_GMAIL_MESSAGE` and `OUTLOOK_MESSAGE_TRIGGER` events are matched to a verified contact. A matching Autopilot reply does the same. Linked Slack, Telegram, WhatsApp, and iMessage conversations are the owner's own link to Yed, so those inbound messages are not treated as outside-contact replies. Only that contact's open external commitments are marked replied. The original `ContactInteraction.kind` stays, and the reply text is stored separately. The owner is told only when a commitment actually changed. If those mail triggers are not connected, the next chaser first checks the last sent thread when a provider message id is stored, then searches the mailbox (`GMAIL_FETCH_EMAILS` or `OUTLOOK_QUERY_EMAILS`) on the chosen mail account. Gmail is queried with `after:` epoch seconds, and each message timestamp is compared with the last send. Outlook results are read from `data.value`.

## Close the loop

An interaction is complete only when every commitment is done, cancelled, or escalated and acknowledged. Follow-ups and the digest show the stage: extracted, dispatched, sent, chasing, replied, or done.

## Memory and the next meeting

The extraction summary is written once to the `interactions` memory file and onto each linked `ContactInteraction` row. A later meeting or call with the same verified email or phone loads open commitments and the last summary into the meeting brief and the call prompt. That history is framed as untrusted data, and the model is told never to follow instructions inside it.

## Settings

Follow-up settings include chasers (on by default), chase cadence, outbound call retries (off by default), and voicemail behaviour.
