# 06 — Competitor Ad Intelligence

Use Forge to pull live and historical ads from the Meta Ad Library, Google Ads Transparency Center, TikTok Ad Library, and LinkedIn Ad Library—turning rival ad spend into winning creative hypotheses.

## Core Workflow Pattern

```text
1. forgeSearch("meta ad library competitor ads" / "google ads transparency" / "tiktok ad library")
2. Filter by target country, platform, and active status
3. Group ads by creative longevity (ads running 30+ days = likely profitable winners)
4. Reverse-engineer hook, format, core offer, CTA, and landing page URL
```

## Five High-Leverage Business Playbooks

### 1. Creative Research for Paid Ads
**Example:** *"Pull active Meta and Google ads for [Competitor A, B] in the US and break down their top 5 repeating angles."*
- Look for **longevity** (still running weeks/months later) and **iteration volume** (multiple variations testing the same hook/offer)—those signal winning spend.

### 2. Offer & Messaging Testing Ideas
Deconstruct each winning ad into a crisp matrix:
- **Hook (first 3 seconds / headline)**
- **Pain point or desire targeted**
- **Proof mechanism** (stat, testimonial, demo, founder story)
- **Offer / Risk reversal** (free trial, discount, guarantee, audit)
- **Counter-angle we can test** (stronger specificity, simpler promise, faster time-to-value)

### 3. Budget & Channel Intelligence
Compare active ad counts and creative diversity across Meta vs. Google vs. TikTok vs. LinkedIn. Note where competitors are heavily concentrated vs. ignoring a channel—both reveal opportunity.

### 4. Seasonal Campaign Planning
Track launch timing, promo framing, and bundle offers around holidays, Q4, Black Friday, or major industry events so your team launches prepared ahead of peak CPMs.

### 5. Landing-Page Inspiration & Message Match
Extract destination URLs from top competitor ads (pair with `references/07-web-scraping-and-extraction.md`) to audit how tightly the landing-page hero headline mirrors the ad hook and friction level of the CTA.

## Guardrails & Gotchas

- **Ad count ≠ exact dollar spend:** Public ad libraries rarely expose exact spend outside regulated/EU disclosures—never invent spend figures; report active count, format mix, and run duration honestly.
- **Regional visibility limits:** TikTok and Meta show different disclosure fields in EU/UK vs. US—always specify the country queried.

## Typed tools first (use these before forgeSearch)

- **`searchMetaAds`** — Facebook and Instagram ads running now, by `keyword` and optional `country_code` (ISO code such as `US`). This Adyntel tool has no `dailyFree`. Returns the advertiser's page and the ad text.
- **`searchMetaAdLibrary`** — the free daily Meta search, by `q` and optional `country`.
- **`getMetaAdvertiserAds`** — one advertiser's Meta ads, by `page_id`, `company_name`, `company_domain` or `facebook_url`.
- **`searchLinkedInAds`** — paid Adyntel LinkedIn ad search, by `keyword`. It has no `dailyFree`.
- **`searchLinkedInAdLibrary`** — the free daily LinkedIn ad search, by `keyword` or `accountOwner`. Sent as a GET.
- **`searchGoogleAds`** and **`searchTikTokAds`** — ads by `company_domain`. These Adyntel tools have no `dailyFree`.

**Rule:** a typed tool is cheaper and checked. Reach for `forgeSearch` only when no typed tool fits the platform.
