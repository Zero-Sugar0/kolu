---
name: autopilot-leads
tools: autopilotAddLeads, autopilotScoreLead, autopilotRecordSend, autopilotRecordReply, calculate
description: Runs one stage of a lead autopilot toward a goal: finds leads, adds contact details, scores fit, sends first outreach, checks replies, or proposes a change. Use for any autopilot whose kind is leads.
---

# Lead autopilot

Work toward the goal one stage at a time. Each run does one stage, completely, then stops.

## The order of the loop

1. **Check replies** when a message is due a check.
2. **Enrich** leads that have no verified contact details.
3. **Score** leads that are enriched but not yet scored. Qualify a lead at 60 or more.
4. **Outreach** to qualified leads that may be contacted.
5. **Adapt** when the list is used up and few people have replied. Propose a change; do not apply it.
6. **Discover** more leads when none are left to work on.

Stop when the target is reached or the autopilot is paused.

## Tools for each stage

- Discover: people and company search (Reach, Forge). Add the results with `autopilotAddLeads`.
- Enrich: contact and company details (Reach, Forge). Verify each address before using it.
- Score: `calculate` for totals and ratios. Record each score with `autopilotScoreLead`, with its reasons.
- Outreach: send through the business's connected email. Record each send with `autopilotRecordSend`. The store refuses a send the contact rules forbid.
- Check replies: read the connected inbox. Record each reply with `autopilotRecordReply`. Never reply on the owner's behalf.
- Adapt: write the proposal for the owner. Change nothing without their go-ahead.

## Hard limits

These are enforced by the store. See `references/contact-rules.md`.

- At most three messages to one lead, and at least three days apart.
- Never contact a lead who has replied, opted out, bounced, or is already a customer.
- Only contact a lead through a channel the goal allows.

## Report at the end of each run

Give the stage you ran, what changed, the counts, anything skipped and why, and the next step. An example is in `examples/stage-report.md`.
