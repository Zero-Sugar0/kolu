import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHART_TYPES,
  funnelIsDescending,
  isChartResult,
  RADIAL_MAX_RINGS,
  radialRings,
  shareOf,
} from "@/lib/charts/chart-types";

const base = { points: [{ label: "A", value: 2 }], title: "T" };

describe("isChartResult", () => {
  it("still accepts the four original types, so saved charts keep drawing", () => {
    for (const chartType of ["bar", "line", "area", "pie"]) {
      assert.equal(isChartResult({ ...base, chartType }), true, chartType);
    }
  });

  it("accepts every new type", () => {
    for (const chartType of CHART_TYPES) {
      assert.equal(isChartResult({ ...base, chartType }), true, chartType);
    }
  });

  it("rejects an unknown type, empty data, and non-finite values", () => {
    assert.equal(isChartResult({ ...base, chartType: "sankey" }), false);
    assert.equal(
      isChartResult({ ...base, chartType: "bar", points: [] }),
      false
    );
    assert.equal(
      isChartResult({
        ...base,
        chartType: "bar",
        points: [{ label: "A", value: Number.NaN }],
      }),
      false
    );
  });

  it("accepts an optional unit, and rejects a unit that is not text", () => {
    assert.equal(
      isChartResult({ ...base, chartType: "bar", unit: "min" }),
      true
    );
    assert.equal(isChartResult({ ...base, chartType: "bar", unit: 5 }), false);
  });
});

describe("shareOf", () => {
  it("gives a whole percentage, and zero when there is no total", () => {
    assert.equal(shareOf(1, 4), 25);
    assert.equal(shareOf(2, 3), 67);
    assert.equal(shareOf(5, 0), 0);
  });
});

describe("radialRings", () => {
  it("keeps the largest values first, and caps the number of rings", () => {
    const points = Array.from({ length: RADIAL_MAX_RINGS + 3 }, (_, i) => ({
      label: `L${i}`,
      value: i,
    }));
    const rings = radialRings(points);
    assert.equal(rings.length, RADIAL_MAX_RINGS);
    assert.equal(rings[0].value, RADIAL_MAX_RINGS + 2);
  });
});

describe("funnelIsDescending", () => {
  it("is true when each stage is no bigger than the one before", () => {
    assert.equal(
      funnelIsDescending([
        { label: "Leads", value: 40 },
        { label: "Qualified", value: 18 },
      ]),
      true
    );
  });

  it("is false when a later stage is bigger", () => {
    assert.equal(
      funnelIsDescending([
        { label: "Leads", value: 10 },
        { label: "Won", value: 12 },
      ]),
      false
    );
  });
});
