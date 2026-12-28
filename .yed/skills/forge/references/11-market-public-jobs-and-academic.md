# 11 — Market & Public Data (Stocks, Crypto, Jobs & Academic)

Use Forge to enrich business decisions with public market data, hiring-signal intelligence, academic research, macro indicators, and compensation benchmarks.

## Core Workflow Pattern

```text
1. Identify the exact signal needed (price/OHLC, job postings, filings, papers, weather/macro)
2. forgeSearch(...) and confirm data freshness / timestamp / currency
3. Triangulate with company firmographics (references/02-company-firmographics-and-funding.md)
4. Output decision-ready takeaways with clear dates, units, and uncertainty caveats
```

## Five High-Leverage Business Playbooks

### 1. Hiring Signal Intelligence
Track open roles at target accounts or competitors as leading indicators:
- Spikes in **Enterprise AEs / Solutions Engineers** → pushing upmarket
- New **Compliance / Security** hires → preparing SOC 2 / enterprise or new regulated market
- New **Localization / Regional Managers** → geographic expansion
- Sudden freeze in open roles → potential cost-cutting or pivot

### 2. Investment & Competitive Research Support
Pull equity prices, crypto market metrics, SEC filings, and firmographics together into concise research memos—always distinguishing historical facts from market expectations.

### 3. Academic & Industry Trend Monitoring
Search recent papers, preprints, and public datasets to validate technical claims, spot emerging benchmarks, or anchor thought-leadership articles in credible primary sources.

### 4. Macro-Informed Go-to-Market
Overlay economic indicators, FX shifts, seasonality, or regional weather data against demand curves to improve inventory, pricing, or regional campaign timing.

### 5. Talent Market Mapping
Analyze open job postings across a role family to extract median/band salary ranges, required skill stacks, remote vs. hybrid ratios, and which competitors are competing hardest for the same talent.

## Typed job tools

- **`searchLinkedInJobs`** — LinkedIn jobs by `search`, `location` or `companyId`. Sent as a GET.
- **`searchIndeedJobs`** — Indeed US jobs by `query`, optional `location`.
- **`searchGlassdoorJobs`** — Glassdoor jobs by `query`, optional `remote`.
- **`searchRemoteOkJobs`** — Remote OK jobs, optional `keyword` or `tag`.
- **`searchWeWorkRemotelyJobs`** — We Work Remotely jobs, optional `category` and `keyword`.

## Guardrails & Gotchas

- **Live vs. delayed market data:** Always stamp exact UTC/local date and time on stock/crypto quotes and note whether figures are delayed or end-of-day.
- **Informational, not financial advice:** Present research memos objectively without guaranteeing investment returns.
