import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Client, Schedule } from "@upstash/qstash";
import {
  reconcilePathSchedule,
  scheduleIdForPath,
  schedulesForPath,
} from "./schedules";

function schedule(
  partial: Partial<Schedule> & Pick<Schedule, "scheduleId">
): Schedule {
  return {
    createdAt: 1,
    cron: "0 * * * *",
    destination: "https://worker.example.com/api/agent/daily-check",
    isPaused: false,
    method: "POST",
    retries: 3,
    ...partial,
  };
}

function fakeClient(initial: Schedule[]) {
  const schedules = [...initial];
  const deleted: string[] = [];
  const created: { cron: string; destination: string; scheduleId?: string }[] =
    [];
  const client = {
    schedules: {
      create: (input: {
        cron: string;
        destination: string;
        scheduleId?: string;
      }) => {
        created.push(input);
        const scheduleId = input.scheduleId ?? `generated-${created.length}`;
        schedules.push(
          schedule({
            cron: input.cron,
            destination: input.destination,
            scheduleId,
          })
        );
        return Promise.resolve({ scheduleId });
      },
      delete: (scheduleId: string) => {
        deleted.push(scheduleId);
        const index = schedules.findIndex(
          (entry) => entry.scheduleId === scheduleId
        );
        if (index >= 0) {
          schedules.splice(index, 1);
        }
        return Promise.resolve();
      },
      list: () => Promise.resolve([...schedules]),
    },
  } as unknown as Client;
  return { client, created, deleted, schedules };
}

describe("scheduleIdForPath", () => {
  it("is stable for the daily-check path", () => {
    assert.equal(
      scheduleIdForPath("/api/agent/daily-check"),
      "yed-api-agent-daily-check"
    );
  });
});

describe("reconcilePathSchedule", () => {
  it("creates one schedule with a stable id", async () => {
    const { client, created } = fakeClient([]);
    const result = await reconcilePathSchedule({
      client,
      cron: "0 * * * *",
      destination: "https://worker.example.com/api/agent/daily-check",
      requireCronMatch: true,
    });
    assert.equal(result.created, true);
    assert.equal(result.scheduleId, "yed-api-agent-daily-check");
    assert.equal(created.length, 1);
    assert.equal(created.at(0)?.scheduleId, "yed-api-agent-daily-check");
  });

  it("keeps the stable schedule and deletes a duplicate tick for the same path", async () => {
    const { client, created, deleted } = fakeClient([
      schedule({ scheduleId: "yed-api-agent-daily-check" }),
      schedule({
        destination: "https://yed.example.com/api/agent/daily-check",
        scheduleId: "legacy-duplicate",
      }),
    ]);
    const result = await reconcilePathSchedule({
      client,
      cron: "0 * * * *",
      destination: "https://worker.example.com/api/agent/daily-check",
      requireCronMatch: true,
    });
    assert.equal(result.created, false);
    assert.equal(result.scheduleId, "yed-api-agent-daily-check");
    assert.deepEqual(deleted, ["legacy-duplicate"]);
    assert.equal(created.length, 0);
  });

  it("replaces a leftover random-id schedule with the stable id", async () => {
    const { client, created, deleted } = fakeClient([
      schedule({ scheduleId: "scd_old_random" }),
    ]);
    const result = await reconcilePathSchedule({
      client,
      cron: "0 * * * *",
      destination: "https://worker.example.com/api/agent/daily-check",
      requireCronMatch: true,
    });
    assert.equal(result.created, true);
    assert.equal(result.scheduleId, "yed-api-agent-daily-check");
    assert.deepEqual(deleted, ["scd_old_random"]);
    assert.equal(created.at(0)?.scheduleId, "yed-api-agent-daily-check");
  });

  it("replaces a stable schedule whose cron no longer matches", async () => {
    const { client, created, deleted } = fakeClient([
      schedule({
        cron: "15 * * * *",
        destination: "https://worker.example.com/api/agent/memory-maintain",
        scheduleId: "yed-api-agent-memory-maintain",
      }),
    ]);
    const result = await reconcilePathSchedule({
      client,
      cron: "0 * * * *",
      destination: "https://worker.example.com/api/agent/memory-maintain",
      requireCronMatch: true,
    });
    assert.equal(result.created, true);
    assert.equal(result.scheduleId, "yed-api-agent-memory-maintain");
    assert.deepEqual(deleted, ["yed-api-agent-memory-maintain"]);
    assert.equal(created.at(0)?.cron, "0 * * * *");
    assert.equal(created.at(0)?.scheduleId, "yed-api-agent-memory-maintain");
  });

  it("still matches schedules by path", () => {
    const matches = schedulesForPath(
      [
        schedule({ scheduleId: "a" }),
        schedule({
          destination: "https://worker.example.com/api/agent/recipes",
          scheduleId: "b",
        }),
      ],
      "/api/agent/daily-check"
    );
    assert.equal(matches.length, 1);
  });
});
