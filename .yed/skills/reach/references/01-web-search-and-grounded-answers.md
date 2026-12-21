# 01 — Web Search & Grounded Answers

Use Reach to replace stale training-cutoff guesses with live, cited web and AI-search results.

**Common Reach ecosystems:** Keenable (clean own-index web search & page fetch), Search1API (global search + Chinese web), AI Search (ChatGPT Search, Gemini, Google AI Mode), fresh web search with embeddings/extraction.

## Five High-Leverage Business Playbooks

### 1. Daily Competitive Intelligence Brief
Run targeted recency-filtered searches per competitor (`pricing`, `launch`, `funding`, `outage`, `partnership`) → deduplicate overlapping press releases → synthesize **What Changed | Why It Matters | Recommended Move**, attaching exact source URLs.

### 2. Internal Cited Research Agent
Break complex questions into 2–4 focused sub-queries, execute web search + page fetch on the top authoritative pages (never trust snippets alone for numbers or dates), and cite every factual claim inline.

### 3. Automated Market Landscape Reports
Combine live search results with grounded summaries across category leaders, challengers, pricing norms, and emerging trends—clearly stamping the research date on every report.

### 4. Real-Time Sales Call Prep & Live Answers
Answer prospect questions fast (compliance rules, competitor integrations, recent news, industry benchmarks) in 2–4 crisp, source-backed bullets reps can read aloud mid-call.

### 5. High-Signal Niche Trend Monitoring
Filter out SEO listicles and recycled press releases; surface only primary announcements, new technical benchmarks, regulatory changes, and credible founder/operator discussions.

## Example Flow

```text
1. reachDiscover("live web search recent competitor news")
2. reachInspect(<best_search_endpoint>) → confirm recency filter & per-call price
3. reachRun({ query: "Acme Pay pricing OR launch", time_range: "7d", num_results: 10 })
4. Fetch top 3 primary pages if snippets omit key numbers/dates
5. Return tight brief with inline source links
```

## Gotchas
- Query AI Search engines (`ChatGPT Search`, `Google AI Mode`, `Gemini`) to audit how buyers see your brand—pair with `references/06-seo-backlinks-and-geo.md`.
- Always verify dates on returned articles; undated pages often recycle old stats.
