import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentFileName, isImageFile } from "@/lib/files/agent-file-view";

describe("agent file view", () => {
  it("uses the filename when there is one", () => {
    assert.equal(
      agentFileName("https://x.test/a/abc.png", "chart.png"),
      "chart.png"
    );
  });

  it("falls back to the last part of the URL", () => {
    assert.equal(
      agentFileName("https://x.test/files/report%20v2.pdf"),
      "report v2.pdf"
    );
  });

  it("falls back to file for a URL it cannot read", () => {
    assert.equal(agentFileName("not a url"), "file");
  });

  it("treats only image media types as images", () => {
    assert.equal(
      isImageFile({ mediaType: "image/png", name: "a", url: "u" }),
      true
    );
    assert.equal(
      isImageFile({ mediaType: "application/pdf", name: "a", url: "u" }),
      false
    );
    assert.equal(isImageFile({ name: "a", url: "u" }), false);
  });
});

import { displayName, fileKind } from "@/lib/files/agent-file-view";

describe("fileKind", () => {
  it("names a Word file a Document and a spreadsheet a Spreadsheet", () => {
    assert.deepEqual(
      fileKind(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ),
      {
        category: "Document",
        label: "DOCX",
        tone: "word",
      }
    );
    assert.equal(
      fileKind(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      ).label,
      "XLSX"
    );
    assert.equal(fileKind("application/pdf").category, "Document");
  });

  it("falls back to a generic file for a type it does not know", () => {
    assert.deepEqual(fileKind("application/x-unknown"), {
      category: "File",
      label: "application/x-unknown",
      tone: "generic",
    });
    assert.equal(fileKind(undefined).category, "File");
  });
});

describe("displayName", () => {
  it("reads a file name as a title", () => {
    assert.equal(displayName("sample-review.docx"), "Sample review");
    assert.equal(displayName("full_record_listing.pdf"), "Full record listing");
  });

  it("keeps a name with no extension as it is", () => {
    assert.equal(displayName("report"), "Report");
  });
});

import { agentFileLogo } from "@/lib/files/agent-file-view";

describe("agentFileLogo", () => {
  it("takes the logo of a document only from the app's own storage", () => {
    assert.equal(
      agentFileLogo({
        yed: { logoUrl: "/api/files/agent-files/user-1/logo.png" },
      }),
      "/api/files/agent-files/user-1/logo.png"
    );
  });

  it("refuses any other address, and a file with no logo", () => {
    assert.equal(
      agentFileLogo({ yed: { logoUrl: "https://example.com/logo.png" } }),
      undefined
    );
    assert.equal(agentFileLogo(undefined), undefined);
    assert.equal(agentFileLogo({}), undefined);
  });
});
