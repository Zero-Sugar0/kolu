import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REPORT_INSTRUCTIONS } from "@/artifacts/report/instructions";
import {
  artifactKinds,
  documentHandlersByArtifactKind,
} from "@/lib/artifacts/server";

describe("artifact kinds", () => {
  it("has a server handler for every kind, and no extra handlers", () => {
    const handled = documentHandlersByArtifactKind.map(
      (handler) => handler.kind
    );
    assert.deepEqual([...handled].sort(), [...artifactKinds].sort());
  });

  it("lists report and web as kinds", () => {
    assert.ok(artifactKinds.includes("report"));
    assert.ok(artifactKinds.includes("web"));
  });

  it("tells the report writer to use the renderer's formats", () => {
    assert.match(REPORT_INSTRUCTIONS, /mermaid/);
    assert.match(REPORT_INSTRUCTIONS, /LaTeX/);
    assert.match(REPORT_INSTRUCTIONS, /tables/);
  });
});
