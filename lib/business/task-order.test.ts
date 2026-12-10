import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TASK_PRIORITIES } from "@/lib/business/task-order";
import { task } from "@/lib/db/schema";

describe("TASK_PRIORITIES", () => {
  it("lists every priority in the database enum, once", () => {
    const fromSchema = [...task.priority.enumValues].sort();
    assert.deepEqual([...TASK_PRIORITIES].sort(), fromSchema);
    assert.equal(new Set(TASK_PRIORITIES).size, TASK_PRIORITIES.length);
  });

  it("puts the most urgent priority first", () => {
    assert.equal(TASK_PRIORITIES[0], "urgent");
    assert.equal(TASK_PRIORITIES.at(-1), "low");
  });
});
