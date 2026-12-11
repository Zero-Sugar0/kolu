import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { barGeometry } from "@/lib/dashboard/chart";

describe("barGeometry", () => {
  it("scales the tallest bar to the full height and keeps every bar inside the width", () => {
    const bars = barGeometry([0, 5, 10], 300, 100);
    assert.equal(bars[2].height, 100);
    assert.equal(bars[1].height, 50);
    assert.equal(bars[0].height, 0);
    for (const bar of bars) {
      assert.ok(bar.x >= 0 && bar.x + bar.width <= 300);
    }
  });

  it("draws empty bars when every value is zero, without dividing by zero", () => {
    assert.deepEqual(
      barGeometry([0, 0]).map((bar) => bar.height),
      [0, 0]
    );
    assert.deepEqual(barGeometry([]), []);
  });
});
