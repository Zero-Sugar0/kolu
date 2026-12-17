import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DASHBOARD_SECTIONS } from "@/lib/dashboard/types";
import { createDashboardTools } from "./dashboard";

describe("showDashboard sections", () => {
  it("accepts every section type in one call", () => {
    const { showDashboard } = createDashboardTools(
      "00000000-0000-4000-8000-000000000000"
    );
    const schema = showDashboard.inputSchema as unknown as {
      safeParse: (value: unknown) => { success: boolean };
    };
    const result = schema.safeParse({
      range: "week",
      sections: [...DASHBOARD_SECTIONS],
    });
    assert.equal(result.success, true);
  });
});
