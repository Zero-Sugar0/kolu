# 02 — Company Data, Firmographics & Funding Intel

Use Forge to map industries, filter ideal customer profiles (ICPs), track funding rounds and leadership changes, and score opportunities using live growth signals.

**Common provider ecosystems in Forge:** Crunchbase (funding & investors), Diffbot (knowledge-graph lookup), PredictLeads (firmographics, launches, hires, tech stack, lookalikes, customers/partners).

## Core Workflow Pattern

```text
1. forgeSearch("company firmographics and funding by domain")
2. forgeSearch("company lookalikes tech stack discovery")
3. forgeGet(...) → inspect returned fields (headcount, revenue, funding, tech)
4. Normalize domains (strip https://, www., trailing paths) before batch calling
5. Score & segment accounts with explicit criteria
```

## Five High-Leverage Business Playbooks

### 1. ICP Refinement & Filtered List Building
**Example:** *"Find 25 B2B SaaS companies (50–250 employees) using HubSpot + Stripe that raised Series A–B in the last 12 months."*
- **Execution:** Start with company discovery filtered by industry, employee band, geography, and funding recency. Layer tech-stack detection only on matching candidates to minimize cost.

### 2. Competitive Intelligence Brief
**Example:** *"Compare our top 3 competitors on recent funding, hiring velocity, detected tech stack, and leadership shifts."*
- **Execution:** Pull funding history + open roles + news/launches + tech changes. Translate raw facts into **strategic implications** (e.g., *"Competitor X stopped hiring SMB SDRs and added 6 Enterprise AEs → moving upmarket; open wedge for us in SMB"*).

### 3. Investment / M&A Screening
**Example:** *"Screen this batch of 20 startups for founding year, headcount trend, total raised, lead investors, and overlapping lookalikes."*
- **Output:** Clean comparison table flagging missing/stale figures explicitly as `Not disclosed`—never fabricate revenue or valuation estimates.

### 4. Sales Prioritization Scoring
Score existing pipeline accounts on a transparent 0–100 rubric using live signals:
- Recent funding round (<6 months): `+30`
- Headcount growth >15% YoY or hiring in buyer dept: `+25`
- Complementary tech stack detected: `+20`
- Recent executive hire or product launch: `+15`
- Strong ICP firmographic match: `+10`

### 5. Living Market Mapping
Cluster an industry segment into clear sub-categories (Leader, Challenger, Emerging, Niche) with headcount, HQ, core offering, pricing tier (pair with `references/07-web-scraping-and-extraction.md`), and funding stage.

## Guardrails & Gotchas

- **Domain normalization prevents wasted calls:** Always normalize URLs to bare domains (`acme.com`).
- **Stale headcount & estimates:** Revenue/employee ranges from third-party estimators vary—cite the provider name and treat figures as directional estimates rather than audited financials.
