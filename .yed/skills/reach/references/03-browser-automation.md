# 03 — Browser Automation

When HTTP scrapers get blocked by anti-bot walls, login gates, multi-step forms, or JavaScript-heavy dashboards, Reach provides stealth headless browsers and AI browser agents.

**Scope in this app:** YED can only reach browser work that a catalog endpoint performs in a single run (use `reachDiscover` to find one). It cannot open a live browser session, keep one open between turns, or use saved logins. If a task needs one of those, say so and ask the owner to do that step.

## Five High-Leverage Business Playbooks

### 1. Anti-Bot & Multi-Step Form Workflows
Navigate dynamic forms, cookie banners, dropdown cascades, and pagination flows that break static scrapers. Verify the confirmation screen/ID after submitting.

### 2. Password-Protected Portal Extraction
Logged-in portals are out of scope. Do not ask for passwords, cookies, or session tokens in chat, and do not try to get past a login. Ask the owner to export the file (invoice, statement, report) and share it.

### 3. Visual QA & Screenshot Monitoring
Capture desktop (`1440px`) and mobile (`390px`) screenshots of critical landing pages, checkout flows, and pricing tables after deploys to catch broken layouts, cut-off buttons, or overlapping banners.

### 4. Complex JS-Heavy Dashboards
Interact with React/Vue BI dashboards, date pickers, tab filters, and export triggers to collect live operational metrics.

### 5. Scheduled Click/Filter/Pagination Workflows
Automate recurring collection runs on directories or government portals requiring stateful sessions—always set a **per-run spend cap** first so a stuck loop is refused by `maxCostUsd` instead of spending past the cap.

## Gotchas
- **Cost & latency discipline:** Browser runs cost more and take longer than HTTP extraction—always check if `references/02-website-scraping-and-extraction.md` can do the job first.
- **Confirm irreversible portal actions:** Submitting live orders, payments, or legal forms inside a logged-in portal requires explicit human approval.
- **Close/release sessions cleanly** once data is captured so you aren't billed for idle browser time.
