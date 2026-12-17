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

describe("normalizePage", () => {
  const text = { body: "Hello", kind: "text" };

  it("reads sections sent as a JSON string", async () => {
    const { normalizePage } = await import("./normalize");
    const { page, notes } = normalizePage({
      sections: JSON.stringify([text]),
      title: "Week",
    });
    assert.equal(page.sections.length, 1);
    assert.deepEqual(notes, []);
  });

  it("turns a chart into a bar or pie section", async () => {
    const { normalizePage } = await import("./normalize");
    const { page } = normalizePage({
      sections: [
        {
          chartType: "bar",
          kind: "chart",
          points: [{ label: "A", value: 2 }],
          title: "Price",
        },
        {
          chartType: "pie",
          kind: "chart",
          points: [{ label: "B", value: 40 }],
          title: "Focus",
        },
      ],
      title: "Week",
    });
    const [bar, pie] = page.sections;
    assert.equal(bar?.kind, "bar");
    assert.equal(pie?.kind, "pie");
  });

  it("drops an empty link and keeps the prompt", async () => {
    const { normalizePage } = await import("./normalize");
    const { page } = normalizePage({
      sections: [
        {
          actions: [{ href: "", label: "Draft", prompt: "Draft a note" }],
          kind: "buttons",
        },
      ],
      title: "Week",
    });
    const [section] = page.sections;
    assert.equal(
      section?.kind === "buttons" && section.actions[0]?.prompt,
      "Draft a note"
    );
  });

  it("leaves out a bad section, keeps the rest, and says so", async () => {
    const { normalizePage } = await import("./normalize");
    const { page, notes } = normalizePage({
      sections: [text, { kind: "video", src: "x" }],
      title: "Week",
    });
    assert.equal(page.sections.length, 1);
    assert.equal(notes.length, 1);
  });

  it("fails only when no section can be shown", async () => {
    const { normalizePage } = await import("./normalize");
    assert.throws(() =>
      normalizePage({ sections: [{ kind: "video" }], title: "Week" })
    );
  });
});
