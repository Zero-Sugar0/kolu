import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isDaytonaCapacityError,
  withDaytonaCapacityRetry,
} from "./daytona-retry";

test("recognizes Daytona runner-capacity rejections", () => {
  const error = new Error(
    "no runner in region 'us-east-ash-1' can accept a start right now; retry shortly"
  );
  assert.equal(isDaytonaCapacityError(error), true);
});

test("does not classify arbitrary command failures as retryable", () => {
  assert.equal(
    isDaytonaCapacityError(new Error("command exited with code 1")),
    false
  );
  assert.equal(isDaytonaCapacityError(new Error("request timed out")), false);
});

test("retries capacity rejections with bounded exponential delays", async () => {
  let calls = 0;
  const delays: number[] = [];
  const result = await withDaytonaCapacityRetry(
    () => {
      calls += 1;
      if (calls < 4) {
        return Promise.reject(
          new Error(
            "no runner in region 'us-east-ash-1' can accept a start right now"
          )
        );
      }
      return Promise.resolve("started");
    },
    {
      sleep: (milliseconds) => {
        delays.push(milliseconds);
        return Promise.resolve();
      },
    }
  );

  assert.equal(result, "started");
  assert.equal(calls, 4);
  assert.deepEqual(delays, [500, 1000, 2000]);
});

test("does not retry non-capacity errors", async () => {
  let calls = 0;
  const failure = new Error("command failed");
  await assert.rejects(
    withDaytonaCapacityRetry(
      () => {
        calls += 1;
        return Promise.reject(failure);
      },
      { sleep: () => Promise.resolve() }
    ),
    (error) => error === failure
  );
  assert.equal(calls, 1);
});

test("preserves the final capacity error after the retry limit", async () => {
  let calls = 0;
  const failure = new Error(
    "no runner in region 'us-east-ash-1' can accept a start right now"
  );
  await assert.rejects(
    withDaytonaCapacityRetry(
      () => {
        calls += 1;
        return Promise.reject(failure);
      },
      { attempts: 3, sleep: () => Promise.resolve() }
    ),
    (error) => error === failure
  );
  assert.equal(calls, 3);
});
