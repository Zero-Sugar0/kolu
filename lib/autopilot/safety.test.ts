import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pickDue } from "@/lib/autopilot/due";
import { buildWatchPrompt } from "@/lib/autopilot/kinds";
import { statusForScore } from "@/lib/autopilot/rules";

describe("statusForScore", () => {
  it("keeps a lead under 60 as scored", () => {
    assert.equal(statusForScore(59), "scored");
    assert.equal(statusForScore(0), "scored");
  });

  it("qualifies a lead at 60 and above", () => {
    assert.equal(statusForScore(60), "qualified");
    assert.equal(statusForScore(100), "qualified");
  });
});

describe("watch prompts", () => {
  it("tell every watch not to act for the owner", () => {
    for (const kind of ["competitor", "seo", "hiring"] as const) {
      const prompt = buildWatchPrompt(kind, {
        goal: "Track rivals",
        profile: {},
        today: "2026-12-18",
      });
      assert.match(prompt, /Do not send a message/);
    }
  });
});

describe("pickDue", () => {
  const at = (iso: string | null) => (iso ? new Date(iso) : null);

  it("runs never-run autopilots first, then the longest waiting", async () => {
    const picked = await pickDue(
      [
        { id: "recent", lastRunAt: at("2026-12-10T00:00:00Z"), userId: "u1" },
        { id: "never", lastRunAt: null, userId: "u1" },
        { id: "old", lastRunAt: at("2026-12-01T00:00:00Z"), userId: "u1" },
      ],
      async () => true,
      10
    );
    assert.deepEqual(
      picked.map((row) => row.id),
      ["never", "old", "recent"]
    );
  });

  it("skips owners without an active plan", async () => {
    const picked = await pickDue(
      [
        { id: "a", lastRunAt: null, userId: "paid" },
        { id: "b", lastRunAt: null, userId: "free" },
      ],
      async (userId) => userId === "paid",
      10
    );
    assert.deepEqual(
      picked.map((row) => row.id),
      ["a"]
    );
  });

  it("stops at the limit after skipping unpaid owners", async () => {
    const picked = await pickDue(
      [
        { id: "free", lastRunAt: null, userId: "free" },
        { id: "p1", lastRunAt: at("2026-12-01T00:00:00Z"), userId: "paid" },
        { id: "p2", lastRunAt: at("2026-12-02T00:00:00Z"), userId: "paid" },
      ],
      async (userId) => userId === "paid",
      1
    );
    assert.deepEqual(
      picked.map((row) => row.id),
      ["p1"]
    );
  });

  it("reaches eligible autopilots past a long run of owners without a plan", async () => {
    const unpaid = Array.from({ length: 300 }, (_, index) => ({
      id: `free-${index}`,
      lastRunAt: null,
      userId: `free-${index}`,
    }));
    const picked = await pickDue(
      [
        ...unpaid,
        {
          id: "paid",
          lastRunAt: new Date("2026-12-01T00:00:00Z"),
          userId: "paid",
        },
      ],
      async (userId) => userId === "paid",
      1
    );
    assert.deepEqual(
      picked.map((row) => row.id),
      ["paid"]
    );
  });
});
