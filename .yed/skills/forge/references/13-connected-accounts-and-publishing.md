# 13 — Connected Accounts: Analytics, Ad Managers & Social Publishing

*Extended Forge capability for acting inside the team's own connected accounts.*

Unlike read-only public data endpoints, Forge also connects to **your team's own OAuth accounts** for first-party measurement and execution—including **Google Analytics (GA4), Google Search Console, Google Ads, Google Business Profile, Google Tag Manager, Meta Ads, TikTok Ads, Microsoft Advertising, Pinterest Ads, Snapchat Ads, YouTube, LinkedIn, Slack, X, TikTok, Instagram, Facebook Pages**, and multi-network publishing via **Postiz**.

## Core Workflow Pattern

```text
1. Call forgeTeamTools to verify which first-party accounts are already connected (unmetered!)
2. Pull read-only performance/baseline data first (e.g., last 28d vs. prior 28d)
3. Draft exact post copy, creative refs, budget change, or campaign edits
4. Present clearly for human approval → execute write ONLY after confirmation
5. Verify returned post ID / campaign status / live URL
```

## Core Business Playbooks

### 1. First-Party Performance Synthesis
Pull GA4 conversions + Search Console organic clicks + Meta/Google/TikTok Ads spend together to calculate blended CAC/MER and spot wasted spend across channels.

### 2. Multi-Channel Social Publishing (via Postiz or native platforms)
Adapt one core asset cleanly per network (sharp hook for X, structured insight for LinkedIn, visual caption + hashtags for Instagram/TikTok, title/chapters for YouTube), verify schedule timezone, and confirm before publishing live.

### 3. Ad Budget & Status Optimization
Audit active campaigns for rising CPA, fatigued creatives, or zero-conversion ad sets. Propose exact surgical edits (`Campaign ID | Current Budget | Proposed Budget | Reason`)—never alter live budgets silently.

## Guardrails & Gotchas

- **Zero silent writes:** Any public social post, ad budget change, campaign pause/launch, or Slack broadcast **must** pass a human approval gate first.
- **Channel attribution trap:** Do not sum platform-reported conversions across Meta + Google + TikTok as deduplicated total revenue—reconcile against GA4 or Stripe/Shopify.
