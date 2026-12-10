import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveStoredFileRefs, storedFileRef } from "@/lib/files/body-files";

const url = "/api/files/agent-files/user-1/a.png";
const files: Record<string, { contentType: string; data: Buffer }> = {
  "agent-files/user-1/a.png": {
    contentType: "image/png",
    data: Buffer.from("PNG"),
  },
  "uploads/user-1/notes.csv": {
    contentType: "text/csv",
    data: Buffer.from("a,b"),
  },
};
const read = async (pathname: string) => files[pathname] ?? null;

describe("resolveStoredFileRefs", () => {
  it("replaces an image reference with base64 content", async () => {
    const out = await resolveStoredFileRefs(
      { media: storedFileRef(url), text: "hi" },
      "user-1",
      read
    );
    assert.deepEqual(out, {
      media: Buffer.from("PNG").toString("base64"),
      text: "hi",
    });
  });

  it("replaces a text file reference with its text", async () => {
    const csv = "/api/files/uploads/user-1/notes.csv";
    assert.equal(
      await resolveStoredFileRefs(storedFileRef(csv), "user-1", read),
      "a,b"
    );
  });

  it("refuses another owner's file", async () => {
    await assert.rejects(
      resolveStoredFileRefs(storedFileRef(url), "user-2", read),
      /Only files you sent or stored/
    );
  });

  it("leaves ordinary values alone", async () => {
    const value = { items: [1, "two", null], nested: { flag: true } };
    assert.deepEqual(await resolveStoredFileRefs(value, "user-1", read), value);
  });
});
