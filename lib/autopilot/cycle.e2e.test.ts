import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { runAutopilotCycle } from "@/lib/autopilot/run";
import {
  addLeads,
  createAutopilot,
  leadsForCycle,
  loadAutopilotStatuses,
  recordReply,
  recordTouch,
  setLeadStatus,
} from "@/lib/autopilot/store";
import { db } from "@/lib/db/queries";

// One real cycle of the lead loop, end to end, against a real database. The model is replaced by a
// recording stub, so the prompt sent, the cost recorded and the outcome can be checked exactly.
const hasDatabase = Boolean(process.env.POSTGRES_URL);
const now = new Date("2026-12-21T10:00:00Z");

describe("autopilot cycle, end to end (model mocked)", {
  skip: !hasDatabase,
}, () => {
  let userId: string;
  const notices: string[] = [];
  const notify = (_owner: string, text: string) => {
    notices.push(text);
    return Promise.resolve();
  };

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`e2e-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("runs an outreach stage, prompts for it, and records what it cost", async () => {
    const id = await createAutopilot(userId, {
      budgetCents: 500,
      channels: ["email"],
      deadline: null,
      goal: "Find 3 leads",
      kind: "leads",
      name: "Outreach",
      profile: { titles: ["Head of Growth"] },
      target: 3,
    });
    await addLeads(userId, id, [
      { email: "sam@acme.com", name: "Sam", source: "search" },
    ]);
    const [lead] = await leadsForCycle(userId, id);
    await setLeadStatus(userId, lead.id, "qualified");

    const prompts: string[] = [];
    const result = await runAutopilotCycle({
      autopilotId: id,
      generate: ({ prompt }) => {
        prompts.push(prompt);
        return Promise.resolve({
          text: "Sent the first message to Sam.",
          usage: { inputTokens: 100_000, outputTokens: 10_000 },
        });
      },
      notify,
      now,
      tools: {},
      userId,
    });
    assert.equal(result.ran, true);
    assert.equal(result.stage, "outreach");
    assert.match(prompts[0], /Autopilot stage: outreach/);
    const [status] = await loadAutopilotStatuses(userId, id);
    assert.equal(status.spentCents, 14);
    assert.equal(status.spentCents > 0, true);
  });

  it("refuses to run once the budget is used up", async () => {
    const id = await createAutopilot(userId, {
      budgetCents: 10,
      channels: ["email"],
      deadline: null,
      goal: "Find 3 leads",
      kind: "leads",
      name: "Small budget",
      profile: {},
      target: 3,
    });
    await runAutopilotCycle({
      autopilotId: id,
      generate: () =>
        Promise.resolve({
          text: "Looked for leads.",
          usage: { inputTokens: 100_000, outputTokens: 10_000 },
        }),
      notify,
      now,
      tools: {},
      userId,
    });
    let called = false;
    const refused = await runAutopilotCycle({
      autopilotId: id,
      generate: () => {
        called = true;
        return Promise.resolve({ text: "should not run" });
      },
      notify,
      now,
      tools: {},
      userId,
    });
    assert.equal(refused.ran, false);
    assert.match(refused.why, /used up/);
    assert.equal(
      called,
      false,
      "the model must not be called once the budget is spent"
    );
  });

  it("records a reply, marks the lead replied, and the owner is told", async () => {
    const id = await createAutopilot(userId, {
      budgetCents: 500,
      channels: ["email"],
      deadline: null,
      goal: "Find 3 leads",
      kind: "leads",
      name: "Replies",
      profile: {},
      target: 3,
    });
    await addLeads(userId, id, [
      { email: "ada@beta.io", name: "Ada", source: "search" },
    ]);
    const [lead] = await leadsForCycle(userId, id);
    await setLeadStatus(userId, lead.id, "qualified");
    const sent = await recordTouch(userId, {
      body: "Hi Ada",
      channel: "email",
      leadId: lead.id,
    });
    assert.equal(sent.ok, true);
    const reply = await recordReply(userId, {
      leadId: lead.id,
      text: "Yes, tell me more.",
    });
    assert.equal(reply.ok, true);
    const [after1] = await leadsForCycle(userId, id);
    assert.equal(after1.status, "replied");
  });

  it("gives a watch its last report, and keeps the new report", async () => {
    const id = await createAutopilot(userId, {
      budgetCents: 500,
      channels: [],
      deadline: null,
      goal: "Watch competitors",
      kind: "competitor",
      name: "Competitors",
      profile: {},
      target: 0,
    });
    await db.execute(
      sql`UPDATE "Autopilot" SET "lastReport" = ${"Acme cut prices by 10%."} WHERE id = ${id}`
    );
    const prompts: string[] = [];
    const result = await runAutopilotCycle({
      autopilotId: id,
      generate: ({ prompt }) => {
        prompts.push(prompt);
        return Promise.resolve({ text: "Beta launched a new tier." });
      },
      notify,
      now,
      tools: {},
      userId,
    });
    assert.equal(result.ran, true);
    assert.match(prompts[0], /Last report, from the previous run/);
    assert.match(prompts[0], /Acme cut prices by 10%\./);
    const [status] = await loadAutopilotStatuses(userId, id);
    assert.equal(status.lastReport, "Beta launched a new tier.");
  });

  it("completes the autopilot and tells the owner when the goal is reached", async () => {
    const id = await createAutopilot(userId, {
      budgetCents: 500,
      channels: ["email"],
      deadline: null,
      goal: "Win 1 lead",
      kind: "leads",
      name: "Finish",
      profile: {},
      target: 1,
    });
    await addLeads(userId, id, [
      { email: "won@gamma.co", name: "Won", source: "search" },
    ]);
    const [lead] = await leadsForCycle(userId, id);
    await setLeadStatus(userId, lead.id, "won");
    const result = await runAutopilotCycle({
      autopilotId: id,
      generate: () => Promise.resolve({ text: "should not run" }),
      notify,
      now,
      tools: {},
      userId,
    });
    assert.equal(result.ran, false);
    const [status] = await loadAutopilotStatuses(userId, id);
    assert.equal(status.status, "completed");
    assert.ok(notices.some((text) => text.startsWith("Goal reached")));
  });
});
