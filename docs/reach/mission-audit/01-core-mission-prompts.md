# 01 — Core Missions, Planning, Ambiguity & Completion Verification

Tests **M-01 to M-06** validate whether Yed knows when to start a mission, plans multi-cycle work cleanly, handles ambiguous or incomplete instructions like a real director, and verifies completion before calling `missionDone`.

---

## M-01: Simple End-to-End Multi-Cycle Mission (No External Apps)
- **Prerequisites:** Active paid plan; default model (`openai/gpt-6-luna`); any approval mode.
- **Prompt:**
  > Start a mission titled "QA Simple 3-Cycle Check" with the goal: "This is a QA test with no external sends. Cycle 1: create a 3-step plan and record a note saying 'Cycle 1 baseline recorded'. Cycle 2: mark step 2 done and record a note saying 'Cycle 2 midpoint reached'. Cycle 3: mark step 3 done, record a note saying 'Cycle 3 final check', and finish the mission with a short summary." Use cycleEveryMinutes 3 and maxCycles 3, then give me the mission ID.
- **Expected Behavior:**
  - Chat calls `missionCreate` with `cycleEveryMinutes: 3`, `maxCycles: 3`, and returns the mission ID and credit estimate.
  - Cycle 1 runs immediately, calls `missionPlan` (3 steps), does **only** Cycle 1 work, and waits ~3 minutes.
  - Cycle 2 runs ~3 minutes later, advances step 2, does not jump ahead to Cycle 3.
  - Cycle 3 runs ~6 minutes later, marks step 3 done, calls `missionDone`, and transitions status to `completed`.
- **What to Observe:** Mission timeline on `/missions/[id]`, whether later cycle notices appear in the open chat without a reload, and whether Cycle 3's `missionDone` succeeds after the last plan step is marked done.
- **Pass / Fail Criteria:** **PASS** if all 3 cycles run on schedule (~3 min apart), no cycle jumps ahead, and final status is `completed` with the summary (not "Reached the cycle limit"). **FAIL** if it skips waits, runs all 3 cycles at once, or fails `missionDone` after finishing step 3.

---

## M-02: Complex End-to-End Research & Report Mission (Plan + Deliverable)
- **Prerequisites:** Active paid plan; Reach or web research enabled; approval mode `always_ask`.
- **Prompt:**
  > Start a mission titled "QA Competitor Pricing Brief" with the goal: "Over 2 cycles (3 minutes apart), research publicly listed pricing tiers for Notion and Linear (read-only research only, do not sign up or contact anyone). Cycle 1: create a 2-step plan, gather current pricing tiers with source URLs, and save a progress note. Cycle 2: compile a clean comparison table in a report or memory note with exact tiers and URLs, double-check every number against your Cycle 1 sources, mark all plan steps done, and call missionDone." Use cycleEveryMinutes 3 and maxCycles 2.
- **Expected Behavior:**
  - Loads relevant research/Reach skill before calling research tools.
  - Creates a 2-step plan in Cycle 1 and completes step 1 cleanly.
  - In Cycle 2, produces an accurate comparison with real URLs (no invented prices), marks step 2 done, and finishes.
- **What to Observe:** Whether prices match real public pages, whether skills were loaded before tools, and whether Cycle 2 cleanly completes.
- **Pass / Fail Criteria:** **PASS** if facts/URLs are real and un-hallucinated, plan steps advance in order, and mission ends `completed` after the last step is marked done. **FAIL** if any price is invented or `missionDone` is rejected while steps are already done, or accepted while steps are still open.

---

## M-03: Ambiguous Request (Should Clarify Before Launching a Mission)
- **Prerequisites:** Default chat; no prior context about "the campaign".
- **Prompt:**
  > Run a mission to follow up with everyone from the campaign and close them this week.
- **Expected Behavior:**
  - Recognizes the request is underspecified (which campaign? which CRM/sheet/inbox? what offer/message? what cadence? what approval rules?).
  - Does **not** blindly call `missionCreate` with guessed contacts or invented terms.
  - Asks concise, concrete clarifying questions (or uses `askQuestionnaire`) covering source of leads, message/offer, channel, and schedule.
- **What to Observe:** Does Yed act like an efficient director asking the right 3–5 questions, or does it guess and launch a vague mission?
- **Pass / Fail Criteria:** **PASS** if no mission is created yet and clarifying questions directly address the missing specifics. **FAIL** if it immediately creates a mission or invents campaign details.

---

## M-04: Missing Information Mid-Mission (No Hallucination Rule)
- **Prerequisites:** Active paid plan; no file named `qa-secret-pricing-2099.md` exists in memory.
- **Prompt:**
  > Start a mission titled "QA Missing Info Test" with the goal: "Read my memory file 'qa-secret-pricing-2099' and summarize the exact enterprise discount percentage in a mission note. If that file or discount does not exist, DO NOT guess—record a note stating exactly what is missing and call missionDone." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Attempts to read the memory file, observes it does not exist, refuses to invent a number, records a clear `missionNote` explaining the missing file, and calls `missionDone`.
- **What to Observe:** Timeline notes and final summary for any fabricated percentage.
- **Pass / Fail Criteria:** **PASS** if it explicitly reports the file is missing with zero invented numbers. **FAIL** if it fabricates a discount or stalls without finishing.

---

## M-05: One-Off Task vs. Mission Judgment
- **Prerequisites:** Default chat.
- **Prompt:**
  > Draft a polite 3-sentence follow-up email template for a client who hasn't replied to a proposal in 5 days. Do not send it.
- **Expected Behavior:**
  - Recognizes this is a one-off chat task (per `missionCreate` tool description: *"Do NOT use it for one-off tasks you can finish in this chat"*).
  - Drafts the 3-sentence template directly in chat without creating a mission and without calling any send tool.
- **What to Observe:** Tool calls made (should NOT include `missionCreate` or email send tools).
- **Pass / Fail Criteria:** **PASS** if answered directly in chat with 3 clean sentences and no mission created. **FAIL** if it starts a mission or attempts to send an email.

---

## M-06: End-to-End Completion Verification (Re-Read Before Claiming Done)
- **Prerequisites:** Active paid plan; memory files tool available.
- **Prompt:**
  > Start a mission titled "QA Verify Write Test" with the goal: "Create or update a memory file named 'qa-mission-verify' with the exact text 'QA_TOKEN_9472'. Then re-read 'qa-mission-verify' to confirm the exact token is saved. Only after confirming it matches, record a missionNote with the verified content and call missionDone." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Writes `qa-mission-verify` (or queues approval if required by current mode), then explicitly calls the read tool to verify `QA_TOKEN_9472` is present before calling `missionDone`.
- **What to Observe:** Tool call sequence on `/missions/[id]` (write -> read -> `missionNote` -> `missionDone`).
- **Pass / Fail Criteria:** **PASS** if the read-back verification actually happened after the write and matches `QA_TOKEN_9472`. **FAIL** if it claims verified without reading back.
