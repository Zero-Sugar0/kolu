# 10 — Reviews & App-Store Intelligence

Use Forge to turn customer reviews across Trustpilot, G2, Capterra, Yelp, Google Reviews, Apple App Store, and Google Play into early warning systems, product roadmaps, ASO gains, and sales proof.

## Core Workflow Pattern

```text
1. forgeSearch("trustpilot g2 app store reviews")
2. Filter by recency (last 30–90 days for live health) AND star rating (1–2★ for bugs/churn, 5★ for proof)
3. Cluster themes by frequency + severity with verbatim short quotes
4. Separate actionable defects from one-off user errors
```

## Five High-Leverage Business Playbooks

### 1. Reputation Management
Pull new negative reviews continuously, categorize (`Billing`, `Bug`, `Support Delay`, `Shipping`, `Expectation Gap`), and draft calm, specific, policy-accurate response drafts for human sign-off.

### 2. Product Feedback Loops
Mine recurring feature requests and UX friction points across 90 days of reviews. Rank each theme by `mention_count × churn_severity` and produce engineer-ready tickets (link to Linear/Jira when requested).

### 3. Competitive Review Analysis
Compare your product vs. 2–3 rivals on:
- Overall rating trend (improving vs. sliding)
- Top 3 praised strengths
- Top 3 recurring complaints (your messaging wedge!)

### 4. App-Store Optimization (ASO)
Track keyword ranks, recent release-note cadence, rating velocity after updates, and crash/login complaints appearing immediately after new app versions drop.

### 5. Sales Enablement & Social Proof Mining
Extract crisp, high-trust 5★ quotes mentioning concrete outcomes (`"cut onboarding from 2 weeks to 2 days"`) for landing pages, battlecards, and sales decks. Preserve exact reviewer attribution and platform link.

## Typed review tools

- **`getGoogleMapsReviews`** — reviews for one place, by `place_id`.
- **`getG2Reviews`** — G2 reviews, by product `product` slug.
- **`getCapterraReviews`** — Capterra reviews, by the product page `url`.

## Guardrails & Gotchas

- **Recency beats lifetime average:** A product with 4.6★ lifetime can still be collapsing if the last 30 days dropped to 3.4★ after a broken release—always check recent velocity.
- **Never fabricate or cherry-pick quotes:** Quote reviewers verbatim with source platform and date.
