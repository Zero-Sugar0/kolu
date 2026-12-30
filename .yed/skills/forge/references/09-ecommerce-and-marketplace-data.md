# 09 — E-Commerce Product & Marketplace Data

Use Forge to extract real-time pricing, bestseller ranks, stock status, seller info, and customer reviews across Amazon, TikTok Shop, Walmart, and major marketplaces.

## Core Workflow Pattern

```text
1. forgeSearch("amazon product search pricing reviews" / "tiktok shop products")
2. Always pass exact marketplace/region (US, UK, DE, etc.) and currency
3. Pull product details + rating histogram + sample reviews together for complete context
4. Compare unit prices (normalize pack sizes / oz / count!) before recommending pricing moves
```

## Five High-Leverage Business Playbooks

### 1. Competitive Pricing Strategy
Track competitor ASIN/SKU list price, deal/coupon price, Prime/shipping badges, rating count, and stock status. **Normalize by unit** (e.g., `$/unit` or `$/oz`) so multi-packs don't mislead pricing decisions.

### 2. Assortment & Category Gap Analysis
Pull top 30–50 bestsellers in a category; map price bands, feature clusters, star ratings, and unmet sub-niches (high demand + weak ratings <4.0★ = prime entry opportunity).

### 3. Supplier & Dropship Vetting
Inspect seller rating, review count, fulfillment method, shipping lead times, catalog breadth, and red-flag customer complaints (`late delivery`, `wrong item`, `cheap material`) before shortlisting suppliers.

### 4. Review Mining for Product Development
Aggregate 1★–3★ reviews on competing SKUs into ranked **defect & wish-list clusters** with representative verbatim quotes and frequency counts. Feed straight into R&D, packaging, and PDP objection handling.

### 5. Marketplace Expansion Planning
Evaluate search volume (pair with `references/03-seo-keywords-serp-and-aeo.md`), average review moat (how many reviews top 5 listings hold), price compression, and ad density before expanding into a new channel or region.

## Typed marketplace tools

- **`getAmazonProduct`** — one product by `asin`, optional `country`.
- **`getAmazonProductReviews`** — reviews by `asin` or `url`.
- **`searchEtsyProducts`** — Etsy listings by `query`.

## Guardrails & Gotchas

- **Sponsored vs. organic rankings:** Always separate paid/sponsored placements from organic bestsellers so demand isn't overstated.
- **Bundle/pack distortion:** Compare per-unit economics, not headline listing prices.
