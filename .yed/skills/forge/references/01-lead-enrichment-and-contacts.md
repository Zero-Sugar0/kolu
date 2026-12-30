# 01 — Lead Enrichment & Verified Contact Finding

Use Forge to turn raw company names, domains, LinkedIn URLs, or attendee lists into verified, outreach-ready decision-maker records—without paying for five separate per-seat enrichment subscriptions.

**Common provider ecosystems in Forge:** Hunter (email discovery & deliverability verification), Lusha (B2B person/phone enrichment), People Data Labs / PDL (role & career history), Apollo (contact search), LeadMagic (mobile & social lookups).

## Core Workflow Pattern

```text
1. forgeSearch("find decision makers by company domain")
2. forgeSearch("verify work email deliverability")
3. forgeGet(...) → compare cost/result, hit rate, and fields returned
4. call(...) on target company/person list → deduplicate by email + domain
5. Output scored, outreach-ready table with verification status & personalization hook
```

## Five High-Leverage Business Playbooks

### 1. Outbound Sales Acceleration
**Mission:** Feed target companies → find buyers → verify work emails → add a concrete personalization hook.
- **Example prompt:** *"Build a clean outbound list for these 15 fintechs targeting VP of Finance or CFO with verified work emails and one recent hook per company."*
- **Execution:**
  1. Search roles per domain (`VP Finance`, `CFO`, `Head of Finance`).
  2. Verify every returned email before including it—**never** drop unverified guesses into an outbound sequence.
  3. Pull 1 recent trigger per company (pair with `references/02-company-firmographics-and-funding.md` or `references/14-buying-signals-and-local-intel.md`).
- **Sample Output:**
  | Company | Decision-Maker | Title | Email | Status | Hook |
  | --- | --- | --- | --- | --- | --- |
  | Acme Pay | Dana Boateng | VP Finance | `d.boateng@acmepay.com` | Verified (99%) | Hiring 3 RevOps analysts + Series B closed 6 wks ago |

### 2. Recruiting Talent Sourcing
**Mission:** Pull candidate profiles matching role requirements → enrich direct email/phone → score fit for outreach.
- **Example prompt:** *"Find senior backend engineers in London/remote with Go + Postgres experience, enrich contact info, and rank top 10."*
- **Execution:** Filter by location, current title, tenure (>12 months), and skill keywords; run person/email enrichment only on the top-scoring shortlist to save spend.

### 3. Partnership & Investor Development
**Mission:** Identify exact BD, partnerships, or investment principals → verify emails → prepare warm intro notes.
- **Example prompt:** *"Find Heads of Partnerships at 10 Shopify ecosystem apps and draft tailored partnership angles."*
- **Execution:** Pair contact lookup with product overlap checks so each outreach angle references real mutual value.

### 4. Account-Based Marketing (ABM) Enrichment
**Mission:** Fill missing buying-committee contacts across existing CRM accounts (Champion, Economic Buyer, Technical Evaluator) so sales and marketing run coordinated plays.
- **Execution:** Deduplicate strictly against existing CRM emails/domains before enriching. Skip contacts who recently changed jobs (verify current employer via role-history lookup).

### 5. Event & Conference Follow-Up
**Mission:** Take a raw attendee CSV/list → resolve domains → enrich titles & verified emails → bucket into `Hot Buyer`, `Partner`, `Peer`, and `Skip`.
- **Example:** Process a 40-person event list into 3 segmented follow-up drafts within 24 hours of the event while context is fresh.

## Guardrails & Gotchas

- **Verify before sending:** Catch-all (`accept-all`) domains look valid on syntax checks but still bounce—flag them separately (`risky / catch-all`) rather than labeling them `verified`. When a domain was sent, read `_treg.domain_match` before treating the address as current.
- **Waterfall consciously to save money:** Don't call three paid enrichment providers simultaneously on every row. Try the best-value provider first; only run a second provider on rows that returned empty/missing emails.
- **Role vs. personal email:** Prefer corporate work emails for B2B outreach and respect GDPR/CAN-SPAM/opt-out rules.
