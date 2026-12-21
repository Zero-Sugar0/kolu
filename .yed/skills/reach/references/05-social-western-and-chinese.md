# 05 — Social Platform Data (Western + Chinese)

Reach's standout edge is unified coverage across **Western platforms** (X/Twitter, TikTok, Instagram, Reddit, YouTube, Threads, LinkedIn, Spotify) **and Chinese platforms** (Douyin, Xiaohongshu / RED, Weibo, Chinese web via **Search1API**).

## Five High-Leverage Business Playbooks

### 1. Global Brand Listening & Sentiment
Track mentions, comments, and emerging conversations simultaneously across Western (X, TikTok, Instagram, Reddit, YouTube) and Chinese (Douyin, Xiaohongshu, Weibo) channels. Separate regional sentiment—a product beloved on TikTok US may face completely different objections on Xiaohongshu!

### 2. Niche Content Formats & Hook Discovery
Pull top recent posts in a category → compute engagement rate and outlier ratio (`views / account median`) → extract repeatable hook structures, visual pacing, and trending sounds/topics.

### 3. Global Creator & KOL Discovery
Identify influential creators/KOLs across Western and Chinese ecosystems already discussing relevant problems; vet comment authenticity and posting consistency before outreach.

### 4. Near-Real-Time Competitor Social Tracking
Monitor competitor launch posts, comment complaints, posting frequency, and breakout formats to react while trends are still peaking.

### 5. Cross-Cultural Audience Research
Build unified audience insight briefs comparing Western vs. Chinese buyer language, aesthetic preferences, price objections, and trust signals for global brands and e-commerce sellers.

## Example Flow (Global Trend Check)
```text
1. reachDiscover("xiaohongshu search posts") and reachDiscover("instagram posts hashtags comments")
2. Inspect schemas & confirm per-result vs per-call pricing
3. Pull top 20–30 recent posts per market
4. Synthesize side-by-side table: Market | Top Format | Recurring Hook | Buyer Objection | Example URL
```

## Gotchas
- **Language & slang:** Search Chinese platforms using native Chinese category keywords (translated accurately) rather than English literals—otherwise results miss real viral discussions.
- **Exclude pinned posts** when computing recent engagement baselines.
