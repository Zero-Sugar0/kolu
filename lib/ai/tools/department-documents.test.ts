import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDepartmentDocumentTools } from "@/lib/ai/tools/department-documents";

type ToolLike = {
  execute: (
    input: unknown,
    options: unknown
  ) => Promise<{ message?: string; saved: boolean }>;
};

function saveWith(connected: string[]) {
  const tools = createDepartmentDocumentTools({
    connected: async () => new Set(connected),
    department: "sales",
    userId: "user-test",
  }) as unknown as { saveDocument: ToolLike };
  return tools.saveDocument;
}

const run = (tool: ToolLike, input: Record<string, unknown>) =>
  tool.execute(input, { messages: [], toolCallId: "t" });

describe("saveDocument placement", () => {
  it("does not save into Yed when Notion is connected, and says where to create it", async () => {
    const result = await run(saveWith(["notion"]), {
      body: "Draft text",
      kind: "document",
      title: "Draft",
    });
    assert.equal(result.saved, false);
    assert.match(result.message ?? "", /Notion is connected/);
  });

  it("does not save a document into Yed when Google Docs is connected", async () => {
    const result = await run(saveWith(["googledocs"]), {
      body: "Report",
      kind: "document",
      title: "Report",
    });
    assert.equal(result.saved, false);
    assert.match(result.message ?? "", /Google Docs is connected/);
  });

  it("does not save a table into Yed when Google Sheets is connected", async () => {
    const result = await run(saveWith(["googlesheets"]), {
      body: "a,b",
      kind: "table",
      title: "Leads",
    });
    assert.equal(result.saved, false);
    assert.match(result.message ?? "", /Google Sheets is connected/);
  });
});
