import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fallbackFileFields,
  fileFieldsFromSchema,
} from "@/lib/composio/file-schema";

describe("fileFieldsFromSchema", () => {
  it("detects a file_uploadable field", () => {
    assert.deepEqual(
      fileFieldsFromSchema({
        properties: {
          attachment: { file_uploadable: true, type: "string" },
          subject: { type: "string" },
        },
      }),
      [{ multiple: false, name: "attachment" }]
    );
  });

  it("detects a list of files", () => {
    assert.deepEqual(
      fileFieldsFromSchema({
        properties: {
          attachment: {
            anyOf: [
              { file_uploadable: true, type: "string" },
              {
                items: { file_uploadable: true, type: "string" },
                type: "array",
              },
            ],
          },
        },
      }),
      [{ multiple: true, name: "attachment" }]
    );
  });

  it("falls back to known attachment names", () => {
    assert.deepEqual(fallbackFileFields({ attachment: "file:x", body: "hi" }), [
      { multiple: false, name: "attachment" },
    ]);
  });
});
