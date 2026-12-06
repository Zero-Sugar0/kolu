import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toolsForUserType } from "@/lib/ai/guest-tools";

const tools = {
  createDocument: {},
  editDocument: {},
  getWeather: {},
  listEvents: {},
  sendFile: {},
  updateDocument: {},
} as never;

describe("toolsForUserType", () => {
  it("keeps only the guest tools for a guest", () => {
    assert.deepEqual(Object.keys(toolsForUserType(tools, "guest")).sort(), [
      "createDocument",
      "editDocument",
      "getWeather",
      "updateDocument",
    ]);
  });

  it("keeps every tool for a signed-in user", () => {
    assert.equal(toolsForUserType(tools, "regular"), tools);
  });
});
