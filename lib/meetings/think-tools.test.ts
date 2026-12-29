import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { actionNeedsApprovalMode } from "@/lib/decisions/unified";
import {
  createMeetingNativeTools,
  MEETING_NATIVE_TOOL_NAMES,
} from "@/lib/meetings/native-tools";
import { withServerEndpoints } from "@/lib/meetings/think-function-config";
import { classifyNativeTool } from "@/lib/missions/native-tool-rules";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";

const USER = "user-meeting-tools";

describe("meeting native tools", () => {
  const tools = createMeetingNativeTools(USER, "UTC");

  it("registers every requested native tool and not the delete tools", () => {
    assert.deepEqual(
      Object.keys(tools).sort(),
      [...MEETING_NATIVE_TOOL_NAMES].sort()
    );
    assert.equal("deleteMemoryFile" in tools, false);
    assert.equal("forgetMemory" in tools, false);
  });

  it("is exposed on the live meeting agent", () => {
    const source = readFileSync(
      new URL("./think-tools.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /createMeetingNativeTools/);
    assert.match(source, /meeting_roster/);
    assert.match(source, /read_meeting_chat/);
    assert.match(source, /inspect_screen/);
  });

  it("serializes every native tool as a Deepgram function with an object schema", () => {
    const definitions = callToolDefinitions(tools, { provider: "anthropic" });
    assert.equal(definitions.length, MEETING_NATIVE_TOOL_NAMES.length);
    const configured = withServerEndpoints(definitions, {
      meetingId: "m1",
      publicUrl: "https://app.example",
      token: "t0k3n",
    });
    for (const definition of configured) {
      assert.equal(definition.parameters.type, "object");
      assert.equal(typeof definition.parameters.properties, "object");
      assert.equal(definition.parameters.additionalProperties, false);
      assert.equal(definition.parameters.$schema, undefined);
      assert.equal(definition.parameters.propertyNames, undefined);
      assert.equal(
        JSON.stringify(definition.parameters).includes('"minimum"'),
        false,
        definition.name
      );
      assert.doesNotThrow(() => JSON.stringify(definition));
      assert.equal(
        definition.endpoint.url,
        `https://app.example/api/meetings/tools/m1/${definition.name}`
      );
    }
  });

  it("does not ask for approval before these meeting tools", () => {
    for (const name of MEETING_NATIVE_TOOL_NAMES) {
      const action = classifyNativeTool(name);
      assert.equal(
        actionNeedsApprovalMode(action),
        false,
        `${name} classified as ${action}`
      );
    }
  });
});
