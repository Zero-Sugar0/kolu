import assert from "node:assert/strict";
import test from "node:test";
import { MEETING_THINK_LIVE_PROVIDER } from "./options";

test("meeting Think Live uses restrained Deepgram v1 defaults", () => {
  assert.deepEqual(MEETING_THINK_LIVE_PROVIDER, {
    agent_backchannel_sensitivity: 0.3,
    frustration_max_count: 2,
    presence_check_interval_ms: 8000,
    presence_check_max_count: 1,
    restricted_terms: ["human", "transfer"],
    type: "deepgram",
    version: "v1",
  });
});
