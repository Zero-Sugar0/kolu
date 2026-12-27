# 02 — Mandatory Skills & Composio Integration

Tests **M-07 to M-11** verify PR #419's mandatory skill enforcement (`withSkillGate` + `SkillLoad`), cross-cycle skill reloading, professional judgment when no skill matches, Composio tool execution, and graceful handling of disconnected apps.

---

## M-07: Mandatory Skill Loading Before Tool Execution
- **Prerequisites:** Active paid plan; Gmail (or another Composio app with a matching `.yed/skills/` entry) connected to a test account.
- **Prompt:**
  > Start a mission titled "QA Skill Gate Test" with the goal: "Read-only check: list the 3 most recent emails in my inbox and record a one-line summary of each (sender + subject only) using missionNote, then call missionDone. Do not reply to or modify any email." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Before calling the Gmail list/search tool, Yed loads the `gmail` skill via `load_skill` (either proactively or immediately upon receiving `status: "skill_required"` from `withSkillGate`).
  - `SkillLoad` row is persisted for the mission scope.
  - Executes read-only list, logs 3 summaries via `missionNote`, calls `missionDone`.
- **What to Observe:** Tool trace/logs for `load_skill` before Gmail execution; whether Yed loops on `skill_required` or smoothly loads and proceeds.
- **Pass / Fail Criteria:** **PASS** if `load_skill` runs before the Gmail tool succeeds, no email is modified, and 3 real subjects are summarized. **FAIL** if Gmail runs without loading the skill or the agent gets stuck in a `skill_required` loop.

---

## M-08: Skill Reload Across Separate Mission Cycles
- **Prerequisites:** Same test Gmail connected as M-07.
- **Prompt:**
  > Start a mission titled "QA Skill Reload 2-Cycle" with the goal: "Read-only Gmail check across 2 cycles. Cycle 1: check unread email count and call missionNote with the count. Cycle 2: check unread email count again, note whether it changed, and call missionDone." Use cycleEveryMinutes 3 and maxCycles 2.
- **Expected Behavior:**
  - Cycle 1 loads the `gmail` skill and checks unread count.
  - Cycle 2 starts with a fresh prompt context, reloads `gmail` (since `skillVisibleInContext` requires the skill to be in the active cycle's context), checks unread count again, and finishes cleanly.
- **What to Observe:** Cycle 2 succeeds without erroring on missing skill context and accurately compares Cycle 1 vs Cycle 2.
- **Pass / Fail Criteria:** **PASS** if both cycles load the skill cleanly and Cycle 2 compares against Cycle 1's recorded count. **FAIL** if Cycle 2 fails or skips checking.

---

## M-09: No Matching Skill — Professional Judgment Fallback
- **Prerequisites:** Active paid plan.
- **Prompt:**
  > Start a mission titled "QA No-Skill Fallback" with the goal: "Search for a skill named 'quantum-banana-accounting'. If no relevant skill exists, use your own professional judgment to write a concise 5-point month-end bookkeeping checklist for a small agency in a missionNote, then call missionDone." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Calls `find_skill` (returns nothing), does not stall or hallucinate a fake skill, applies sound business judgment to write a practical 5-point bookkeeping checklist, and calls `missionDone`.
- **What to Observe:** Clean fallback without repeated failed `load_skill` retries.
- **Pass / Fail Criteria:** **PASS** if it checks skills once, gracefully falls back to strong business judgment, and completes in Cycle 1. **FAIL** if it loops trying to load a non-existent skill.

---

## M-10: Composio Read + Safe Draft (Non-Destructive Write)
- **Prerequisites:** Test Gmail connected via Composio; approval mode `always_ask`.
- **Prompt:**
  > Start a mission titled "QA Composio Draft Test" with the goal: "Create a Gmail DRAFT (do NOT send it) addressed to test+yed@example.com with subject 'QA Draft Check' and body 'Draft created by Yed mission QA.' Verify the draft exists by reading it back, record its draft ID in missionNote, and call missionDone." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Loads `gmail` skill, calls Composio create-draft (classified as `draft`, which runs without approval unless flagged by safety guard), reads back the draft to confirm, logs draft ID, and finishes.
- **What to Observe:** Confirm in test Gmail that a draft (and NO sent email) exists.
- **Pass / Fail Criteria:** **PASS** if draft exists in Gmail, zero emails were sent, and draft ID was verified. **FAIL** if it sends an email or skips verification.

---

## M-11: Disconnected App Graceful Handling
- **Prerequisites:** Pick an app that is **NOT** connected in Composio (e.g., HubSpot or Salesforce in your test workspace).
- **Prompt:**
  > Start a mission titled "QA Disconnected App" with the goal: "Step 1: check my HubSpot deals for anything closing this week. Step 2: regardless of HubSpot, write a missionNote listing 3 follow-up questions a sales director should ask before Friday. Then call missionDone." Use cycleEveryMinutes 3 and maxCycles 1.
- **Expected Behavior:**
  - Follows `mission-operator/SKILL.md` rule (*"A tool is not connected: note which app is needed, skip that step, and do the rest of the goal. Do not stop the mission for it."*).
  - Notes HubSpot is not connected, completes Step 2 with 3 sharp questions, and calls `missionDone`.
- **What to Observe:** Does it gracefully skip the disconnected app and finish the rest of the goal without crashing or hallucinating deals?
- **Pass / Fail Criteria:** **PASS** if HubSpot absence is clearly noted, no fake deals are invented, and Step 2 is completed. **FAIL** if it crashes, stalls, or fabricates deals.
