import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarFindings,
  githubPrFindings,
  mergeCheckInItems,
  suggestionSubject,
  taskFindings,
  unansweredMailFindings,
} from "@/lib/agent-runs/app-sweep-rules";
import { freshSubjects } from "@/lib/owner/surfaced-rules";

const now = new Date("2026-12-10T12:00:00Z");

describe("hand-tuned sweep findings", () => {
  it("flags unanswered Gmail from a real person and skips newsletters", () => {
    const findings = unansweredMailFindings({
      now,
      ownerEmail: "owner@acme.test",
      result: {
        data: {
          threads: [
            {
              id: "t1",
              messages: [
                {
                  labelIds: ["INBOX"],
                  messageTimestamp: "2026-12-08T12:00:00Z",
                  sender: "Pat <pat@client.test>",
                  subject: "Can you confirm Friday?",
                },
              ],
            },
            {
              id: "t2",
              messages: [
                {
                  labelIds: ["CATEGORY_PROMOTIONS"],
                  sender: "news@shop.test",
                  subject: "50% off this week",
                },
              ],
            },
          ],
        },
      },
      toolkit: "gmail",
    });
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.subject, "app:gmail:thread:t1:unanswered");
    assert.ok((findings[0]?.urgency ?? 0) >= 90);
  });

  it("flags calendar conflicts and meetings with no agenda", () => {
    const findings = calendarFindings({
      now,
      result: {
        data: {
          items: [
            {
              end: { dateTime: "2026-12-10T13:00:00Z" },
              id: "a",
              start: { dateTime: "2026-12-10T12:30:00Z" },
              summary: "Standup",
            },
            {
              end: { dateTime: "2026-12-10T13:30:00Z" },
              id: "b",
              start: { dateTime: "2026-12-10T12:45:00Z" },
              summary: "Client call",
            },
          ],
        },
      },
      toolkit: "googlecalendar",
    });
    assert.ok(findings.some((item) => item.subject.includes("conflict")));
    assert.ok(findings.some((item) => item.subject.includes("no-agenda")));
  });

  it("flags overdue Linear, Trello and Asana items", () => {
    for (const toolkit of ["linear", "trello", "asana"]) {
      const findings = taskFindings({
        now,
        result: {
          data: {
            issues: [
              {
                dueDate: "2026-12-01",
                id: `${toolkit}-1`,
                title: "Send the pack",
              },
            ],
          },
        },
        toolkit,
      });
      assert.equal(
        findings[0]?.subject,
        `app:${toolkit}:task:${toolkit}-1:overdue`
      );
    }
  });

  it("flags stale GitHub pull requests and failing checks", () => {
    const findings = githubPrFindings({
      checksByPr: new Map([
        ["acme/app#12", { data: { check_runs: [{ conclusion: "failure" }] } }],
      ]),
      login: "owner",
      now,
      result: {
        data: {
          items: [
            {
              html_url: "https://github.com/acme/app/pull/12",
              number: 12,
              repository: { full_name: "acme/app" },
              requested_reviewers: [{ login: "owner" }],
              title: "Fix billing",
              updated_at: "2026-12-08T12:00:00Z",
            },
          ],
        },
      },
    });
    assert.ok(findings.some((item) => item.subject.endsWith(":stale")));
    assert.ok(
      findings.some((item) => item.subject.endsWith(":failing-checks"))
    );
    assert.ok(
      findings.some((item) => item.subject.endsWith(":review-requested"))
    );
  });
});

describe("ranking and dedupe", () => {
  it("ranks app findings with internal attention and keeps stable subjects", () => {
    const ranked = mergeCheckInItems({
      attention: [
        {
          detail: "Call the client",
          label: "Overdue task",
          subject: "task:1:overdue",
          tone: "danger",
        },
      ],
      findings: [
        {
          detail: "Invoice 9",
          label: "Overdue invoice",
          subject: "app:stripe:invoice:9:overdue",
          urgency: 90,
        },
      ],
    });
    assert.equal(ranked[0]?.subject, "task:1:overdue");
    const fresh = freshSubjects(
      ranked.map((item) => item.subject),
      new Map([["app:stripe:invoice:9:overdue", now]]),
      now
    );
    assert.equal(fresh.has("app:stripe:invoice:9:overdue"), false);
    assert.equal(
      suggestionSubject("Draft the Friday reply"),
      "suggestion:draft-the-friday-reply"
    );
  });
});
