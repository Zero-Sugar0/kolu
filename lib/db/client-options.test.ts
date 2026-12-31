import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { postgresClientOptions } from "./client-options";

const saved = process.env.NODE_TEST_CONTEXT;

afterEach(() => {
  if (saved === undefined) {
    delete process.env.NODE_TEST_CONTEXT;
  } else {
    process.env.NODE_TEST_CONTEXT = saved;
  }
});

describe("postgresClientOptions", () => {
  it("closes idle test connections after one second", () => {
    process.env.NODE_TEST_CONTEXT = "1";
    assert.deepEqual(postgresClientOptions(), {
      idle_timeout: 1,
    });
  });

  it("closes idle production connections so Neon can suspend", () => {
    delete process.env.NODE_TEST_CONTEXT;
    assert.deepEqual(postgresClientOptions(), {
      idle_timeout: 20,
      max_lifetime: 1800,
    });
  });
});
