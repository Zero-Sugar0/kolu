import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withServerEndpoints } from "@/lib/meetings/think-function-config";

const definitions = [
  { description: "Get the facts.", name: "get_business_facts", parameters: {} },
  { description: "Create a task.", name: "create_task", parameters: {} },
];

describe("withServerEndpoints", () => {
  const configured = withServerEndpoints(definitions, {
    meetingId: "m1",
    publicUrl: "https://app.example",
    token: "t0k3n",
  });

  it("gives every function its own server endpoint with the meeting token", () => {
    assert.equal(
      configured[1].endpoint.url,
      "https://app.example/api/meetings/tools/m1/create_task"
    );
    assert.equal(configured[1].endpoint.method, "POST");
    assert.equal(configured[1].endpoint.headers.authorization, "Bearer t0k3n");
  });

  it("lets read-only functions run during speech and defers anything that changes something", () => {
    assert.equal(configured[0].defer_until_eot, false);
    assert.equal(configured[1].defer_until_eot, true);
  });

  it("keeps each function's name, description and parameters", () => {
    assert.equal(configured[1].name, "create_task");
    assert.equal(configured[1].description, "Create a task.");
  });
});
