# 08 — AI-Generated Media (Image, Video, Voice & Music)

Use Forge to generate high-volume ad variations, social demos, voiceovers, and training assets on demand—turning creative bottlenecks into rapid testing velocity.

## Core Workflow Pattern

```text
1. Confirm creative brief: platform aspect ratio, audience, hook, brand tone, length, and budget cap
2. forgeSearch("generate image" / "text to video" / "voiceover TTS" / "background music")
3. forgeGet(...) → check cost per asset, max duration, supported aspect ratios, async polling requirements
4. Generate 1–2 pilot assets first → confirm quality → batch approved variants
5. Poll async job IDs until terminal success before claiming completion
```

## Five High-Leverage Business Playbooks

### 1. Ad Creative Production
Generate a structured **hook × visual × CTA** matrix (e.g., 3 visual concepts × 3 headline hooks = 9 variants) sized natively for Meta (`4:5`, `9:16`), TikTok (`9:16`), and YouTube/Display (`16:9`, `1:1`).

### 2. Social Content at Scale
Script tight 15–45s product demos/explainers → generate voiceover + visual scenes + subtle background track → deliver organized asset manifest with captions and posting hooks.

### 3. Personalized ABM Marketing Assets
Create tailored visual mockups, intro clips, or voice messages for Tier-1 target accounts referencing their industry/use case (verify exact spelling of company and prospect names before rendering).

### 4. Internal Training & Onboarding
Convert written SOPs into crisp narrated walkthroughs or short micro-learning clips for faster team onboarding.

### 5. High-Velocity A/B Testing
Label every generated asset systematically (`campaign_concept_hook_aspect_v1`) so performance marketing teams can trace winning ROAS/CTR directly back to creative variables.

## Guardrails & Gotchas

- **Async discipline:** Video and music generation often return a job/prediction ID first. Poll cleanly to completion—never hand back a dead/pending URL as finished work. If the result includes `downloads`, give the user the matching url.
- **Cost guardrails:** Always calculate `unit_cost × variant_count` and get confirmation before firing large video/audio batch runs.
- **Brand & IP safety:** Avoid impersonating real individuals without consent or generating misleading competitor trademarks/claims.
