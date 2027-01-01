// Confidence thresholds for System 1 decisions. Tuned for typesafe-ai/jev-1.16.0.
// Recheck these if DECISION_MODEL changes: the same input can score differently
// on another Jev release or another provider.

// Auto-approve a routine action only when Jev is this sure it is safe.
export const AUTO_APPROVE_SAFE_MIN = 0.95;

// Auto-approve only when harm, policy mismatch, and injection stay at or below this.
export const AUTO_APPROVE_RISK_MAX = 0.05;

// Treat inbound content as prompt injection / policy override at or above this.
export const INJECTION_BLOCK_MIN = 0.85;

// Pre-load a skill only when the chosen skill's probability is at least this.
export const SKILL_ROUTE_MIN = 0.7;

// Skip an expensive event LLM run only when ignore/spam/FYI is at least this.
export const EVENT_IGNORE_MIN = 0.9;

// Urgency is a 0–2 score (low / medium / high). At or above this, never skip.
export const EVENT_URGENT_MIN = 1.5;

// At or below this, a non-act event can be skipped as low-value.
export const EVENT_LOW_VALUE_MIN = 0.4;

// Mark a mission done only when Jev is this sure the goal was delivered.
export const MISSION_COMPLETE_MIN = 0.75;

// After this many unconfident completion checks, allow missionDone so the
// mission cannot loop forever.
export const MISSION_COMPLETE_MAX_REJECTS = 3;

// Match a meeting participant to a calendar attendee only at this confidence.
export const CONTACT_MATCH_MIN = 0.8;

// Choice questions accept at most this many options (gateway limit).
export const MAX_CHOICE_OPTIONS = 255;
