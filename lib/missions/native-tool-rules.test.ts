import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyNativeTool } from "@/lib/missions/native-tool-rules";

describe("classifyNativeTool", () => {
  it("runs reads and reversible writes without waiting", () => {
    assert.equal(classifyNativeTool("readMemoryFile"), "research");
    assert.equal(classifyNativeTool("writeMemoryFile"), "draft");
    assert.equal(classifyNativeTool("editMemoryFile"), "draft");
    assert.equal(classifyNativeTool("saveMemory"), "draft");
    assert.equal(classifyNativeTool("notifyOwner"), "research");
    assert.equal(classifyNativeTool("sendFile"), "draft");
  });

  it("makes deletions wait for the owner", () => {
    assert.equal(classifyNativeTool("deleteMemoryFile"), "delete");
    assert.equal(classifyNativeTool("forgetMemory"), "delete");
    assert.equal(classifyNativeTool("calendarCancel"), "delete");
  });

  it("runs the agent's own sandbox and computer without asking", () => {
    assert.equal(classifyNativeTool("sandboxCreate"), "draft");
    assert.equal(classifyNativeTool("sandboxDelete"), "draft");
    assert.equal(classifyNativeTool("computerClick"), "draft");
  });

  it("lets unknown tools run as drafts", () => {
    assert.equal(classifyNativeTool("somethingNew"), "draft");
  });

  it("classifies calls and meetings by what they do on the outside", () => {
    assert.equal(classifyNativeTool("callPlace"), "place_call");
    assert.equal(classifyNativeTool("callGet"), "research");
    assert.equal(classifyNativeTool("meetingJoin"), "join_meeting");
    assert.equal(classifyNativeTool("meetingSendChat"), "send_outreach");
  });

  it("keeps the name-based rules for tools it has not listed", () => {
    assert.equal(classifyNativeTool("forgeRequest"), "draft");
    assert.equal(classifyNativeTool("forgeBalance"), "research");
    assert.equal(classifyNativeTool("reachDiscover"), "research");
    assert.equal(classifyNativeTool("reachRun"), "draft");
  });

  it("treats skill, display, and inspection tools as research", () => {
    for (const name of [
      "load_skill",
      "find_skill",
      "list_skills",
      "read_skill_resource",
      "calculate",
      "askQuestionnaire",
      "renderChart",
      "renderDiagram",
      "showPage",
      "showDashboard",
      "autopilotStatus",
      "forgeCapabilities",
      "forgeResources",
      "COMPOSIO_SESSION_STATUS",
      "COMPOSIO_SEARCH_TOOLS",
      "COMPOSIO_GET_TOOL_SCHEMAS",
      "convertTimeZone",
      "findTools",
    ]) {
      assert.equal(classifyNativeTool(name), "research", name);
    }
  });

  it("treats browser inspection as research and page actions as drafts", () => {
    for (const name of [
      "chusky_snapshot",
      "chusky_ax",
      "chusky_actionables",
      "chusky_table_rows",
      "chusky_links",
      "chusky_images",
    ]) {
      assert.equal(classifyNativeTool(name), "research", name);
    }
    for (const name of [
      "chusky_navigate",
      "chusky_back",
      "chusky_forward",
      "chusky_refresh",
      "chusky_activate",
      "chusky_click",
      "chusky_drag",
      "chusky_mouse_wheel",
      "chusky_press",
      "chusky_evaluate",
      "chusky_import_cookies",
      "chusky_init_script",
      "chusky_export_storage_state",
      "chusky_import_local_storage",
    ]) {
      assert.equal(classifyNativeTool(name), "draft", name);
    }
  });
});
