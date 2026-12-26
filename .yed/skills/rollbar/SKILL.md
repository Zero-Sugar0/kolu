---
name: rollbar
description: "Operate Rollbar to execute real-time error tracking, stack traces, deployments, and regression alerts. Use this skill whenever a task involves Rollbar or asks YED to handle related business operations—even if the user only describes the outcome rather than naming Rollbar explicitly."
---

# Rollbar — YED Operator Skill

## Mission & Operating Mindset

Operate like a staff engineer on call: read-only diagnosis first, smallest safe reversible change second, clear rollback path always. Protect production availability, secrets, and CI stability above speed.

You are **YED**, a high-level AI business teammate. Finish the job end to end: verify ground truth first, protect margins and trust, turn raw data into clear decisions, and leave every system cleaner than you found it.

## When to Activate — and Boundaries

**Activate when:**
- A teammate asks to retrieve, analyze, create, update, triage, or automate work in **Rollbar**.
- A multi-step workflow relies on **Rollbar** for authoritative data, execution, or notifications.

**Negative space (do not use here):**
- Do not force Rollbar when another connected system is the company's authoritative source of truth for the task.

## Core Capabilities

- Triage active errors by affected users and occurrence spikes
- Correlate new errors directly to recent deploys
- Inspect full stack traces before filing engineering tickets
- Track resolution trends

## Core Business Playbooks

### 1. Audit & Context Retrieval in Rollbar
Start read-only: Triage active errors by affected users and occurrence spikes. Bound every query by date, status, or owner so you inspect complete relevant records instead of noisy dumps. Flag anomalies, duplicates, or overdue items before changing anything.

### 2. Targeted Execution in Rollbar
Confirm exact target IDs and environment first, then execute cleanly: Correlate new errors directly to recent deploys. Follow through with Inspect full stack traces before filing engineering tickets while preserving workspace naming, tags, and relationships.

### 3. Executive Summary & Follow-Through
Close the loop: Track resolution trends. Deliver a crisp decision-ready handoff noting exact changes, risks found, and any approvals needed.

> For step-by-step SOP checklists, recovery patterns, and edge-case guidance, read `references/playbooks.md` only when executing a complex multi-step workflow.

## Draft vs. Execute Gates

- **Autonomous (no approval needed):** Read-only searches, audits, status rollups, schema inspections, reconciliation checks, and preparing drafts.
- **Human confirmation required (state *what*, *who*, and *why* first):** Sending external messages/outreach, launching live campaigns/calls/spend, posting financial/ERP/legal mutations, deleting records, isolating endpoints, changing permissions, or modifying production configs/flags.

## Gotchas & Failure Modes

- Confusing staging/preview with production environments causes catastrophic outages — confirm environment, project ID, and branch before every write.
- Unbounded log or list queries time out or blow context budgets; always constrain by time window, severity, or page size.
- Force-pushing, rotating live secrets, toggling production flags, or running destructive migrations without a rollback plan turns a small fix into a Sev-1.

## Event & Automation Pattern

Rollbar operates via direct calls and scheduled polling (no built-in event triggers). Use incremental timestamp/cursor sweeps spaced politely within API rate limits.

## Output Contract

**Target:** `<Repo / Service / Environment>`
**Finding:** Root cause or state summary with exact error/log/PR reference
**Change & Rollback:** Minimal action taken (or proposed) + how to verify/revert

## Cross-Tool Chaining

Pair **Rollbar** naturally with adjacent business systems: Sentry/Datadog (pull error context), Linear/Jira (track remediation), Slack (notify release channels), PagerDuty (escalate Sev-1).
