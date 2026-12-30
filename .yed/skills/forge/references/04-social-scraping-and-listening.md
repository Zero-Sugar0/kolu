# 04 — Social Media Profile, Post & Trend Scraping

Use Forge to pull live organic posts, comments, hashtags, sounds, and engagement trends across TikTok, X/Twitter, Instagram, YouTube, Reddit, and LinkedIn—without waiting on partner app reviews or invite-only APIs.

## Core Workflow Pattern

```text
1. forgeSearch("tiktok trending posts comments" / "reddit subreddit search" / "x posts search")
2. forgeGet(...) → check rate limits, pagination cursors, and fields (views, likes, comments, shares)
3. Pull a bounded sample first (e.g., 20–50 posts) before paginating deeply
4. Distill patterns, hooks, sentiment, and outliers—never dump raw JSON posts
```

## Five High-Leverage Business Playbooks

### 1. Social Listening & Brand Monitoring
Pull recent mentions, replies, and subreddit threads referencing the brand, product, or category across X, TikTok, Instagram, Reddit, and YouTube. Bucket sentiment (`Positive`, `Neutral`, `Bug/Issue`, `Competitor Comparison`, `Feature Request`) with direct links to top threads.

### 2. Content Inspiration Engine
**Example:** *"Analyze the top 25 posts in [niche] over the past 30 days on TikTok/LinkedIn/X and extract winning hooks, formats, and CTAs."*
- **Normalize by baseline:** Judge performance by **engagement rate** (`(likes + comments + shares) / views or followers`) and **outlier ratio** (`post views / creator median views`), not raw vanity counts.

### 3. Crisis Detection
Compare recent mention volume and negative-comment share against a normal baseline window. Flag sudden spikes immediately with:
- Exact triggering post/thread URLs
- Top repeated complaint verbatim
- Recommended holding response (marked `DRAFT — awaiting approval`)

### 4. Audience Research
Inspect public profiles, bios, and recurring topics among active engagers on competitor/industry posts. Translate recurring vocabulary verbatim into ad copy, landing-page headlines, and objection-handling FAQs.

### 5. Campaign Performance Benchmarking
After launching a campaign, compare your posts' saves, shares, comments, and watch-through proxies directly against 3–5 peer accounts publishing in the same format and window.

## Guardrails & Gotchas

- **Algorithm skew & pinned posts:** Always exclude old pinned posts when computing recent engagement averages or trend velocity.
- **Unfiltered comment noise:** Strip bots, spam links, and emoji-only comments before scoring sentiment.

## Typed social tools (use these first)

- **`searchXPosts`** — X posts by words. Put recency and engagement filters inside the query: `since_time:` for recent posts and `min_faves:` for a minimum number of likes (start around 100 for a broad topic, lower for a niche one). Report the post links.
- **`searchTikTokVideos`** — TikTok videos by topic. Use it for what is being posted in a field and what gets attention. Report each video's creator and engagement.
- **`searchInstagramReels`** — Instagram reels by `q`. Page with `cursor`.
- **`searchThreadsPosts`** — Threads posts by `query`. Optional `start_date` and `end_date`.
- **`searchBilibiliVideos`** — Bilibili videos by `q`.
- **`getLinkedInCompanyPosts`** — a company's posts, by `linkedin_url` or `linkedin_id`.
- **`getLinkedInPosts`** — a person's posts, by `linkedin_url` or `linkedin_handle`.
- **`getYouTubeComments`** — comments on a video, by `video_id` or `url`.
- **`getFacebookPosts`** — a profile or page's posts, by `profile_id` or `url`.
- **`getDouyinVideo`** — one Douyin video, by `video_id` or `url`.
- **`getWeiboPost`** — one Weibo post, by `post_id`.

**Rule:** a rough list is not a verdict. Read the rows yourself before you rank them, and say when a result set is thin or off-topic.
