import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dashboardFallbackText, dashboardFromToolOutput } from "./output";

describe("dashboardFromToolOutput", () => {
  it("fills missing metrics, tables, series, and points", () => {
    const data = dashboardFromToolOutput({
      series: [{ title: "Calls" }],
      tables: [{ title: "Leads" }],
      title: "This week",
    });
    assert.equal(data?.title, "This week");
    assert.deepEqual(data?.metrics, []);
    assert.deepEqual(data?.series, []);
    assert.deepEqual(data?.tables, []);
  });

  it("returns null when the output cannot name a dashboard", () => {
    assert.equal(dashboardFromToolOutput({ metrics: [] }), null);
    assert.equal(dashboardFromToolOutput(null), null);
  });

  it("keeps readable metric text for the fallback", () => {
    const data = dashboardFromToolOutput({
      metrics: [{ label: "Calls", value: "4" }],
      title: "Today",
    });
    assert.ok(data);
    assert.match(dashboardFallbackText(data), /Calls: 4/);
  });
});
