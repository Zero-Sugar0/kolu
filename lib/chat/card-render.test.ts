import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardCard } from "@/components/chat/dashboard-view";
import { PageView } from "@/components/chat/page-view";
import { dashboardFromToolOutput } from "@/lib/dashboard/output";
import { pageFromToolOutput } from "@/lib/page/output";

describe("chat card fallbacks", () => {
  it("renders a bad page as a titled fallback without throwing", () => {
    const page = pageFromToolOutput({
      sections: [{ kind: "table" }, null],
      title: "Leads",
    });
    assert.ok(page);
    const html = renderToStaticMarkup(createElement(PageView, { page }));
    assert.match(html, /Leads/);
  });

  it("renders a dashboard with missing lists without throwing", () => {
    const data = dashboardFromToolOutput({ title: "Today" });
    assert.ok(data);
    const html = renderToStaticMarkup(createElement(DashboardCard, { data }));
    assert.match(html, /Today/);
  });
});
