import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizePage, sanitizePageId } from "./normalize";
import { pageFromToolOutput, shouldShowPageFallback } from "./output";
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

  it("reads a wrapped { notes, page } output when replacing by id", () => {
    const hidden = supersededPageCallIds([
      {
        parts: [
          {
            output: { notes: [], page: { id: "leads", title: "t" } },
            state: "output-available",
            toolCallId: "c1",
            type: "tool-showPage",
          },
        ],
      },
      {
        parts: [
          {
            output: { id: "leads", notes: [], title: "t" },
            state: "output-available",
            toolCallId: "c2",
            type: "tool-showPage",
          },
        ],
      },
    ]);
    assert.deepEqual([...hidden], ["c1"]);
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

  it("reads sections sent as a JSON string", () => {
    const { page, notes } = normalizePage({
      sections: JSON.stringify([text]),
      title: "Week",
    });
    assert.equal(page.sections.length, 1);
    assert.deepEqual(notes, []);
  });

  it("turns a chart into a bar or pie section", () => {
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

  it("drops an empty link and keeps the prompt", () => {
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

  it("leaves out a bad section, keeps the rest, and says so", () => {
    const { page, notes } = normalizePage({
      sections: [text, { kind: "video", src: "x" }],
      title: "Week",
    });
    assert.equal(page.sections.length, 1);
    assert.equal(notes.length, 1);
  });

  it("fails only when no section can be shown", () => {
    assert.throws(() =>
      normalizePage({ sections: [{ kind: "video" }], title: "Week" })
    );
  });

  it("coerces numeric cells, pads ragged rows, sanitizes the id and defaults the title", () => {
    const { page } = normalizePage({
      id: "Leads List",
      sections: [
        {
          columns: ["Name", "Stage"],
          kind: "table",
          rows: [["Acme", 2], ["Beta"]],
          title: "Open",
        },
      ],
    });
    assert.equal(page.id, "leads-list");
    assert.equal(page.title, "Page");
    const [table] = page.sections;
    assert.equal(table?.kind, "table");
    if (table?.kind === "table") {
      assert.deepEqual(table.rows, [
        ["Acme", "2"],
        ["Beta", ""],
      ]);
    }
  });

  it("repairs heading, callout, stats and button shapes models actually send", () => {
    const { notes, page } = normalizePage({
      sections: [
        { kind: "heading", text: "Weekly Leads" },
        {
          items: [
            { label: "New Leads", value: 15 },
            { count: 8, name: "Contacted" },
          ],
          kind: "stats",
        },
        {
          actions: [
            { title: "Increase sales", value: "Increase sales" },
            { title: "Improve product", value: "Improve product" },
          ],
          kind: "buttons",
        },
        { body: "Follow up today.", heading: "Next", kind: "note" },
      ],
      title: "Weekly Leads",
    });
    assert.deepEqual(notes, []);
    assert.equal(page.sections[0]?.kind, "text");
    assert.equal(page.sections[1]?.kind, "stats");
    if (page.sections[1]?.kind === "stats") {
      assert.equal(page.sections[1].items[0]?.value, "15");
      assert.equal(page.sections[1].items[1]?.label, "Contacted");
    }
    assert.equal(page.sections[2]?.kind, "buttons");
    if (page.sections[2]?.kind === "buttons") {
      assert.equal(page.sections[2].actions[0]?.label, "Increase sales");
      assert.equal(page.sections[2].actions[0]?.prompt, "Increase sales");
    }
    assert.equal(page.sections[3]?.kind, "callout");
  });
});

describe("pageFromToolOutput", () => {
  it("reads both the wrapped and the flat tool output", () => {
    const page = {
      id: "week",
      sections: [{ body: "Hello", kind: "text" }],
      title: "Week",
    };
    assert.equal(pageFromToolOutput(page)?.id, "week");
    assert.equal(
      pageFromToolOutput({ notes: ["Section 2 was left out."], page })
        ?.notes?.[0],
      "Section 2 was left out."
    );
    assert.equal(
      pageFromToolOutput({ notes: [], page: { title: "x" } })?.title,
      "x"
    );
    assert.deepEqual(
      pageFromToolOutput({ notes: [], page: { title: "x" } })?.sections,
      []
    );
  });

  it("drops a bad section and keeps a readable title", () => {
    const page = pageFromToolOutput({
      id: "week",
      sections: [
        { body: "Hello", kind: "text" },
        { kind: "table", title: "Broken" },
        null,
      ],
      title: "Week",
    });
    assert.equal(page?.title, "Week");
    assert.equal(page?.sections.length, 1);
    assert.equal(page?.sections[0]?.kind, "text");
    assert.ok(page?.notes?.some((note) => note.includes("Section 2")));
  });
});

describe("shouldShowPageFallback", () => {
  it("hides failed retries when a page in the same reply already drew", () => {
    const parts = [
      {
        output: {
          id: "week",
          sections: [{ body: "Hi", kind: "text" }],
          title: "Week",
        },
        state: "output-available",
        toolCallId: "ok",
        type: "tool-showPage",
      },
      { state: "output-error", toolCallId: "bad-1", type: "tool-showPage" },
      { state: "output-error", toolCallId: "bad-2", type: "tool-showPage" },
    ];
    assert.equal(shouldShowPageFallback(parts, "bad-1"), false);
    assert.equal(shouldShowPageFallback(parts, "bad-2"), false);
  });

  it("shows only the last fallback when every page call failed", () => {
    const parts = [
      { state: "output-error", toolCallId: "bad-1", type: "tool-showPage" },
      { state: "output-error", toolCallId: "bad-2", type: "tool-showPage" },
    ];
    assert.equal(shouldShowPageFallback(parts, "bad-1"), false);
    assert.equal(shouldShowPageFallback(parts, "bad-2"), true);
  });
});

describe("sanitizePageId", () => {
  it("turns a title-like id into a safe page id", () => {
    assert.equal(sanitizePageId("Leads List"), "leads-list");
  });
});
