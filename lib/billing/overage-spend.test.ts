import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UsageSummaryRow } from "@/lib/usage/usage";
import { overageLines, overageTotalUsd } from "./overage-spend";

function row(
  kind: UsageSummaryRow["kind"],
  quantity: number,
  estimatedCostUsd = 0
): UsageSummaryRow {
  return { estimatedCostUsd, kind, quantity };
}

describe("overage lines", () => {
  it("prices customer overage and ignores internal cost", () => {
    const lines = overageLines(
      [
        row("call_overage", 10, 1),
        row("meeting_hour", 3, 99),
        row("browser_overage", 60, 0.06),
        row("catalog_overage", 2, 4.5),
        row("voice_minute", 400, 35),
      ],
      "starter"
    );
    assert.ok(
      Math.abs(
        (lines.find((line) => line.id === "call")?.amountUsd ?? 0) - 1.4
      ) < 1e-9
    );
    assert.equal(lines.find((line) => line.id === "meeting")?.amountUsd, 1.8);
    assert.ok(
      Math.abs(
        (lines.find((line) => line.id === "browser")?.amountUsd ?? 0) - 0.1
      ) < 1e-9
    );
    assert.equal(lines.find((line) => line.id === "catalog")?.amountUsd, 4.5);
    assert.ok(Math.abs(overageTotalUsd(lines) - 7.8) < 1e-9);
  });

  it("shows no meeting overage inside the included hours", () => {
    const lines = overageLines([row("meeting_hour", 2, 2.22)], "starter");
    assert.equal(lines.length, 0);
  });
});
