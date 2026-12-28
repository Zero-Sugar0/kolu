# 03 — SEO, Keyword Research, SERP & AI Visibility (AEO)

Use Forge to uncover search demand, track rankings, audit local packs, and measure whether brands appear inside AI answers and Google AI Overviews.

**Common provider ecosystems in Forge:** Semrush (keyword volume & ideas), DataForSEO Labs (keyword difficulty & SERP), SerpApi (live SERP & AI Overview citations), SE Ranking (rank tracking), Serpstat (competitor keywords), SpyFu (domain & ad history).

## Core Workflow Pattern

```text
1. forgeSearch("keyword volume difficulty and ideas")
2. forgeSearch("live SERP results AI overview citations")
3. forgeGet(...) → compare cost per result vs. per call + supported country/language
4. Always specify explicit location/country + language codes (e.g., US/en, GB/en, GH/en)
5. Cluster keywords by intent and output prioritized action plan
```

## Five High-Leverage Business Playbooks

### 1. Content Strategy at Scale
**Example:** *"Expand seed topic 'B2B invoice automation' into a 20-article prioritized content plan sorted by traffic potential vs. difficulty."*
- **Execution:** Pull related keywords + volume + KD + CPC + intent (`Informational`, `Commercial`, `Transactional`). Group semantically into pillar + cluster topics to prevent cannibalization.

### 2. Competitor Ranking Monitoring
Compare target domain vs. 2–3 competitors:
- **Keyword Gap:** High-intent terms competitors rank #1–10 for where you don't rank.
- **SERP Feature Changes:** Track featured snippets, People Also Ask, video packs, and local packs stealing organic clicks.

## Typed search tools

- **`searchYahoo`** — Yahoo organic results, by `q`, optional `country` and `language`.
- **`searchNews`** — recent news across providers, by `q`. `searchGoogleNews` stays the Google News tool.
- **`askChatGPT`** and **`askGemini`** — the live answer and cited sources, by `q` or `prompt`.

### 3. AI Visibility / AEO Optimization
**Example:** *"Check which brands and cited URLs appear for our top 10 buyer questions in Google AI Overviews and AI answer engines."*
- **Execution:** Pull AI Overview citations and cited-source lists; identify what formats earn citations (comparison tables, clear definitions, original stats, third-party review pages) and recommend exact content upgrades.

### 4. Local SEO Campaigns
Pull local pack results, Google Business Profile attributes, categories, rating counts, and competitor NAP consistency for target cities/service areas. Pair with `references/10-reviews-and-app-store-intel.md`.

### 5. Paid + Organic Synergy
Apply a clean decision threshold:
- **High CPC + High Intent + High KD** → Bid paid immediately while building long-term organic content.
- **Low–Medium KD + Strong Volume** → Target organically first; avoid wasting ad spend.
- **Brand terms with competitor ads** → Monitor via `references/06-competitor-ad-intelligence.md` and defend selectively.

## Guardrails & Gotchas

- **Wrong geo = wrong numbers:** Always pass explicit country/location and language codes; global volume hides regional reality.
- **Compare per-call vs. per-result pricing:** Some providers bill per 1,000 results while others bill per request—check `forgeGet` before pulling 500 keywords.
