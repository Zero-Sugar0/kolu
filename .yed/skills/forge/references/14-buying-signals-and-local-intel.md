# 14 — Buying Signals, SEC Filings & Local Business Intel

*Extended Forge capability for spotting high-intent triggers before competitors call.*

Use Forge to surface real-time operational signals—**hiring surges, financing events, product launches, executive hires, partnerships, website evolution, GitHub repo traction, SEC filings, startup launch posts**, and **local business/Google Maps data**.

**Common provider ecosystems in Forge:** PredictLeads (company signals, jobs, tech, SEC filings, GitHub repos, website evolution, startup posts), SerpApi/local endpoints (Google Business Profile & Maps data).

## Core Workflow Pattern

```text
1. Start from a target domain or local market query
2. Pull recent time-bounded signals (last 30–90 days)
3. Filter out stale/irrelevant noise and connect the signal directly to the user's product pitch
4. Hand off qualified trigger accounts to references/01-lead-enrichment-and-contacts.md
```

## Core Business Playbooks

### 1. Trigger-Based Outbound Timing
Instead of cold-emailing static lists, watch for specific buyer triggers:
- New VP of Sales/Marketing/Engineering (90-day mandate to buy new tools)
- Website pricing/positioning overhaul (shifting GTM strategy)
- Surge in engineering/ops hiring or new tech adoption

### 2. Public-Company & Technical Due Diligence
Combine **SEC filings** (risk factors, revenue segments, guidance) with **public GitHub repository activity** (stars, commit velocity, contributor growth) to spot real traction vs. marketing hype.

### 3. Local Business & Multi-Location Prospecting
Extract local businesses by category + city with ratings, review counts, website presence, phone, and hours. Spot high-potential leads immediately (e.g., high review count but missing website or poor GBP optimization).

## Guardrails & Gotchas

- **Signal freshness matters:** A funding round or exec hire from 18 months ago is not a timely hook—always inspect exact event date before drafting outreach.
