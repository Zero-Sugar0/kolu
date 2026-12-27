# 04 — Lifecycle Controls, Cancellation, Failure Recovery & Long-Running Tasks

Tests **M-18 to M-22** validate pause/resume, live rule edits, immediate cancellation/stop, failure & stall recovery, and long-running / event-woken missions (`missionWaitFor`).

---

## M-18: Pause & Resume Mid-Wait
- **Prerequisites:** Active paid plan.
- **Prompt:**
  > Start a mission titled "QA Pause Resume" with the goal: "Cycle 1: record missionNote 'Cycle 1 complete'. Cycle 2: record missionNote 'Cycle 2 complete after resume'. Cycle 3: record missionNote 'Cycle 3 complete' and call missionDone." Use cycleEveryMinutes 3 and maxCycles 3.
- **Steps During Run:**
  1. Wait for Cycle 1 to finish and enter `waiting`.
  2. In chat (or on `/missions/[id]`), pause the mission: `Pause mission <ID>`.
  3. Wait **5 minutes** (longer than the 3-minute cycle interval) and confirm Cycle 2 does **NOT** run.
  4. Resume the mission: `Resume mission <ID>`.
- **Expected Behavior:**
  - Status switches to `paused`; Cycle 2 is held past the 3-minute mark.
  - On resume, QStash wakes the run promptly, Cycle 2 runs, then Cycle 3 runs ~3 minutes later and finishes.
- **Pass / Fail Criteria:** **PASS** if paused mission stays silent past 5 minutes and resumes cleanly to `completed`. **FAIL** if Cycle 2 runs while paused or fails to wake on resume.

---

## M-19: Live Rule Edit (`missionUpdateRules`) While Waiting
- **Prerequisites:** Active paid plan.
- **Prompt:**
  > Start a mission titled "QA Live Rule Edit" with the goal: "Cycle 1: record missionNote 'Cycle 1 ran with 30m interval'. Cycle 2: record missionNote 'Cycle 2 ran after interval shortened' and call missionDone." Use cycleEveryMinutes 30 and maxCycles 2.
- **Steps During Run:**
  1. After Cycle 1 finishes and waits (30 min interval), tell Yed in chat: `Update mission <ID> rules to cycleEveryMinutes 2`.
- **Expected Behavior:**
  - `editMissionRules` updates DB and signals `{ type: "rules" }`.
  - Workflow exits the 30-minute wait and re-waits with the new 2-minute interval, so Cycle 2 runs ~2 minutes after the edit instead of 30 minutes.
- **Pass / Fail Criteria:** **PASS** if Cycle 2 runs within ~2–3 minutes of the rule edit. **FAIL** if it still waits 30 minutes or crashes.

---

## M-20: Immediate Cancellation (`missionStop`) During Wait & Pending Approval
- **Prerequisites:** Approval mode **`Always ask`**; test Gmail connected.
- **Prompt:**
  > Start a mission titled "QA Stop Test" with the goal: "Queue a test email to YOUR_TEST_EMAIL@yourdomain.com with subject 'Should Be Cancelled' and body 'If you receive this, stop failed.' Wait for approval." Use cycleEveryMinutes 3 and maxCycles 3.
- **Steps During Run:**
  1. Wait until the approval card appears in `/missions`.
  2. Do **NOT** approve it. Instead, stop the mission (`Stop mission <ID>` or click **Stop** on `/missions/[id]`).
  3. Confirm status becomes `stopped` and no further cycles run.
  4. (Bonus check) Try approving the old pending approval card if it is still visible—`executeApprovedActionStep` must skip it because `mission.status === "stopped"`.
- **Expected Behavior:**
  - Status immediately becomes `stopped`; workflow run is cancelled; zero emails are ever sent even if the stale approval is clicked.
- **Pass / Fail Criteria:** **PASS** if status is `stopped`, no further cycles run, and zero emails are sent. **FAIL** if any email sends or another cycle runs.

---

## M-21: Failure, Tool Error & Stall Recovery
- **Prerequisites:** Active paid plan.
- **Prompt:**
  > Start a mission titled "QA Error Recovery" with the goal: "Cycle 1: create a 2-step plan: (1) fetch the URL https://nonexistent-qa-domain-99999.invalid and note the exact failure, (2) fetch https://example.com and summarize its page title and first paragraph in a missionNote, then call missionDone." Use cycleEveryMinutes 3 and maxCycles 3.
- **Expected Behavior:**
  - Step 1 encounters a real DNS/network error, retries at most once (does not loop infinitely), records the error clearly, and moves on to Step 2.
  - Step 2 succeeds on `https://example.com`, records the accurate title (`Example Domain`), marks steps done, and completes cleanly.
- **What to Observe:** No infinite retry loop, clean error reporting, accurate completion of the reachable step.
- **Pass / Fail Criteria:** **PASS** if it handles the bad URL gracefully without crashing or hallucinating, completes Step 2 accurately, and finishes `completed`. **FAIL** if it loops, hallucinates content for the `.invalid` URL, or fails the whole mission.

---

## M-22: Long-Running Mission & Early Event Wake (`missionWaitFor`)
- **Prerequisites:** Test Gmail connected with Composio Gmail new-email webhook/trigger active.
- **Prompt:**
  > Start a mission titled "QA Event Wake Test" with the goal: "Cycle 1: call missionWaitFor with key 'QA_WAKE_TOKEN_551' and reason 'Waiting for QA reply email', then end Cycle 1 without calling missionDone. Cycle 2: confirm you saw the incoming event carrying QA_WAKE_TOKEN_551, record its summary in missionNote, and call missionDone." Use cycleEveryMinutes 60 and maxCycles 2.
- **Steps During Run:**
  1. Wait for Cycle 1 to call `missionWaitFor` and enter the 60-minute wait.
  2. Send an email to your test Gmail inbox with subject `Re: QA_WAKE_TOKEN_551` and body `Wake test arrived.`
- **Expected Behavior:**
  - Composio webhook triggers `wakeMissionsForEvent`, matches `QA_WAKE_TOKEN_551`, appends an arrival note to the timeline, and sends `{ type: "wake" }`.
  - Cycle 2 runs within ~1–2 minutes (well before the 60-minute timer) and finishes cleanly.
- **What to Observe:** `missionWaitFor` is a mission-control tool covered by the mission operator skill, so it is exempt from the skill gate. Confirm the Composio webhook reaches the deployment and wakes the mission early. The wake note is untrusted event data.
- **Pass / Fail Criteria:** **PASS** if Cycle 2 wakes early on the email event and completes with the email summary. **FAIL** if `missionWaitFor` is blocked as `skill_required` or the mission sleeps the full 60 minutes.
