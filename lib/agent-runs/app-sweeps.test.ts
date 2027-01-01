import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  clearMemorySweepPlansForTests,
  memorySweepPlanStore,
} from "@/lib/agent-runs/app-sweep-cache";
import {
  runConnectedAppSweeps,
  setAppSweepRuntimeForTests,
} from "@/lib/agent-runs/app-sweeps";

afterEach(() => {
  setAppSweepRuntimeForTests(null);
  clearMemorySweepPlansForTests();
});

describe("connected app sweeps", () => {
  it("isolates a failing app and still returns findings from another", async () => {
    setAppSweepRuntimeForTests({
      catalogFor: (toolkit) =>
        Promise.resolve({
          categories: toolkit === "docusign" ? ["signatures"] : ["crm"],
          slug: toolkit,
          tools: [
            {
              description: "List waiting items",
              hintsReadOnly: true,
              inputParameters: {
                properties: {
                  limit: { type: "integer" },
                  status: { type: "string" },
                },
              },
              name: "List",
              slug: `${toolkit.toUpperCase()}_LIST_ITEMS`,
            },
          ],
        }),
      execute: (tool) => {
        if (tool.startsWith("DOCUSIGN")) {
          return Promise.reject(new Error("docusign down"));
        }
        return Promise.resolve({
          data: {
            items: [
              {
                id: "deal-1",
                name: "Acme",
                status: "open",
                updatedAt: "2026-11-01T00:00:00Z",
              },
            ],
          },
        });
      },
      generatePlan: () => Promise.resolve(null),
      store: memorySweepPlanStore,
    });
    const result = await runConnectedAppSweeps({
      connected: ["docusign", "pipedrive"],
      now: new Date("2026-12-10T12:00:00Z"),
      timeZone: "UTC",
      userId: "user-1",
    });
    assert.ok(result.failed.includes("docusign"));
    assert.ok(
      result.findings.some((item) => item.subject.includes("pipedrive"))
    );
  });

  it("reuses a cached plan instead of generating again", async () => {
    let generated = 0;
    setAppSweepRuntimeForTests({
      catalogFor: () =>
        Promise.resolve({
          categories: ["signatures"],
          slug: "docusign",
          tools: [
            {
              description: "List envelopes",
              hintsReadOnly: true,
              inputParameters: { properties: { status: { type: "string" } } },
              name: "List",
              slug: "DOCUSIGN_LIST_ENVELOPES",
            },
          ],
        }),
      execute: () =>
        Promise.resolve({
          data: { items: [{ id: "e1", status: "sent", title: "NDA" }] },
        }),
      generatePlan: ({ catalog, now }) => {
        generated += 1;
        return Promise.resolve({
          category: "esignature" as const,
          generatedAt: now.toISOString(),
          steps: [
            {
              args: { status: "sent" },
              interpret: {
                dateFields: ["updatedAt"],
                idFields: ["id"],
                kind: "waiting",
                statusFields: ["status"],
                titleFields: ["title"],
                waitingStatuses: ["sent"],
              },
              proposedAction: {
                action: "send_followup",
                summary: "Remind the signer",
              },
              tool: "DOCUSIGN_LIST_ENVELOPES",
            },
          ],
          toolkit: catalog.slug,
          toolListHash: catalog.tools.map((tool) => tool.slug).join(","),
        });
      },
      store: memorySweepPlanStore,
    });
    const input = {
      connected: ["docusign"],
      now: new Date("2026-12-10T12:00:00Z"),
      timeZone: "UTC",
      userId: "user-1",
    };
    await runConnectedAppSweeps(input);
    await runConnectedAppSweeps(input);
    assert.equal(generated, 1);
  });
});
