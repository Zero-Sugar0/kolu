import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inlineStoredFiles } from "@/lib/files/body-files";

const owned = "/api/files/agent-files/user-1/a.png";
const read = async (pathname: string) =>
  pathname.endsWith("a.png") ? { data: Buffer.from("PNG") } : null;

describe("inlineStoredFiles", () => {
  it("replaces a file reference with base64 content", async () => {
    const out = await inlineStoredFiles(
      { media: { file: { $file: owned } }, text: "hi" },
      "user-1",
      read
    );
    assert.deepEqual(out, {
      media: { file: Buffer.from("PNG").toString("base64") },
      text: "hi",
    });
  });

  it("refuses another owner's file", async () => {
    await assert.rejects(
      inlineStoredFiles({ $file: owned }, "user-2", read),
      /Only files you stored/
    );
  });

  it("leaves ordinary values alone", async () => {
    const body = { items: [1, "two", null], nested: { $file: 3, extra: 1 } };
    assert.deepEqual(await inlineStoredFiles(body, "user-1", read), body);
  });
});
