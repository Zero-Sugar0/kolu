import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { supersededPageCallIds } from "./rules";
import { pageInputSchema } from "./schema";

function pageCall(toolCallId: string, id: string | undefined) {
  return {
    output: { id, title: "t" },
    state: "output-available",
    toolCallId,
    type: "tool-showPage",
  };
}

describe("supersededPageCallIds", () => {
  it("hides an earlier page when a later page reuses its id", () => {
    const hidden = supersededPageCallIds([
      { parts: [pageCall("c1", "leads")] },
      { parts: [{ type: "text" }, pageCall("c2", "leads")] },
    ]);
    assert.deepEqual([...hidden], ["c1"]);
  });

  it("keeps pages with different ids and pages without an id", () => {
    const hidden = supersededPageCallIds([
      { parts: [pageCall("c1", "leads"), pageCall("c2", "rivals")] },
      { parts: [pageCall("c3", undefined)] },
    ]);
    assert.equal(hidden.size, 0);
  });

  it("ignores pages that are still streaming", () => {
    const streaming = { ...pageCall("c1", "leads"), state: "input-streaming" };
    const hidden = supersededPageCallIds([
      { parts: [streaming] },
      { parts: [pageCall("c2", "leads")] },
    ]);
    assert.equal(hidden.size, 0);
  });
});

describe("pageInputSchema", () => {
  const text = { body: "Hello **world**", kind: "text" };

  it("accepts a page with text, a table and buttons", () => {
    const result = pageInputSchema.safeParse({
      sections: [
        text,
        {
          columns: ["Lead"],
          kind: "table",
          rows: [["Acme"]],
          title: "Leads",
        },
        {
          actions: [
            { href: "https://example.com", label: "Open" },
            { label: "Draft emails", prompt: "Draft emails to the top three." },
          ],
          kind: "buttons",
        },
      ],
      title: "Week",
    });
    assert.equal(result.success, true);
  });

  it("refuses a link that is not https", () => {
    const result = pageInputSchema.safeParse({
      sections: [
        {
          actions: [{ href: "http://example.com", label: "Open" }],
          kind: "buttons",
        },
      ],
      title: "Week",
    });
    assert.equal(result.success, false);
  });

  it("refuses a button with both a link and a prompt", () => {
    const result = pageInputSchema.safeParse({
      sections: [
        {
          actions: [
            { href: "https://example.com", label: "Both", prompt: "x" },
          ],
          kind: "buttons",
        },
      ],
      title: "Week",
    });
    assert.equal(result.success, false);
  });

  it("refuses an id with capitals or spaces", () => {
    const result = pageInputSchema.safeParse({
      id: "My Page",
      sections: [text],
      title: "Week",
    });
    assert.equal(result.success, false);
  });
});
