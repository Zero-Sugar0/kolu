import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  clearStageFilesCacheForTests,
  stageComposioFiles,
} from "@/lib/composio/stage-files";

const pathname =
  "agent-files/user-1/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-report.pdf";
const handle = `file:${pathname}`;
const pdf = Buffer.from("%PDF-1.4 test");

const files = {
  [pathname]: { contentType: "application/pdf", data: pdf },
  "agent-files/user-2/bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee-secret.pdf": {
    contentType: "application/pdf",
    data: Buffer.from("%PDF other"),
  },
};

function deps(uploadCalls: { toolSlug: string; toolkitSlug: string }[]) {
  return {
    loadSchema: (toolSlug: string) =>
      Promise.resolve(
        toolSlug === "GMAIL_SEND_EMAIL"
          ? {
              properties: {
                attachment: {
                  anyOf: [
                    { file_uploadable: true },
                    { items: { file_uploadable: true }, type: "array" },
                  ],
                },
                body: { type: "string" },
              },
            }
          : toolSlug === "GOOGLEDRIVE_UPLOAD_FILE"
            ? {
                properties: { file_to_upload: { file_uploadable: true } },
              }
            : null
      ),
    readFile: (path: string) =>
      Promise.resolve(files[path as keyof typeof files] ?? null),
    upload: (input: {
      name: string;
      toolSlug: string;
      toolkitSlug: string;
    }) => {
      uploadCalls.push({
        toolkitSlug: input.toolkitSlug,
        toolSlug: input.toolSlug,
      });
      return Promise.resolve({
        mimetype: "application/pdf",
        name: input.name,
        s3key: `s3/${input.toolSlug}/${input.name}`,
      });
    },
  };
}

afterEach(() => {
  clearStageFilesCacheForTests();
});

describe("stageComposioFiles", () => {
  it("stages a nested multi-execute attachment from a handle", async () => {
    const uploads: { toolSlug: string; toolkitSlug: string }[] = [];
    const staged = await stageComposioFiles({
      deps: deps(uploads),
      payload: {
        tools: [
          {
            arguments: { attachment: handle, body: "See attached." },
            tool_slug: "GMAIL_SEND_EMAIL",
          },
        ],
      },
      toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      userId: "user-1",
    });
    const tools = staged.input.tools as {
      arguments: { attachment: { name: string; s3key: string } };
    }[];
    assert.equal(tools[0]?.arguments.attachment.name, "report.pdf");
    assert.match(
      tools[0]?.arguments.attachment.s3key ?? "",
      /GMAIL_SEND_EMAIL/
    );
    assert.equal(uploads.length, 1);
    assert.equal(uploads[0]?.toolkitSlug, "gmail");
  });

  it("stages a list of attachments", async () => {
    const uploads: { toolSlug: string; toolkitSlug: string }[] = [];
    const staged = await stageComposioFiles({
      deps: deps(uploads),
      payload: { attachment: [handle, handle], body: "Two copies." },
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(Array.isArray(staged.input.attachment), true);
    assert.equal((staged.input.attachment as unknown[]).length, 2);
  });

  it("accepts the legacy stored-file form", async () => {
    const uploads: { toolSlug: string; toolkitSlug: string }[] = [];
    const staged = await stageComposioFiles({
      deps: deps(uploads),
      payload: {
        attachment: `stored-file:/api/files/${pathname}`,
        body: "Legacy.",
      },
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(
      (staged.input.attachment as { name: string }).name,
      "report.pdf"
    );
  });

  it("rejects another owner's file", async () => {
    await assert.rejects(
      stageComposioFiles({
        deps: deps([]),
        payload: {
          attachment:
            "file:agent-files/user-2/bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee-secret.pdf",
        },
        toolName: "GMAIL_SEND_EMAIL",
        userId: "user-1",
      }),
      /Only files you sent or stored|file handle/
    );
  });

  it("rejects raw base64 in a file field", async () => {
    await assert.rejects(
      stageComposioFiles({
        deps: deps([]),
        payload: { attachment: "A".repeat(120) },
        toolName: "GMAIL_SEND_EMAIL",
        userId: "user-1",
      }),
      /file handle/
    );
  });

  it("reuses a cached upload for the same file, tool and toolkit", async () => {
    const uploads: { toolSlug: string; toolkitSlug: string }[] = [];
    const shared = deps(uploads);
    await stageComposioFiles({
      deps: shared,
      payload: { attachment: handle },
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    await stageComposioFiles({
      deps: shared,
      payload: { attachment: handle },
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(uploads.length, 1);
  });

  it("falls back to a share link when a Drive upload is over 5 MB", async () => {
    process.env.AUTH_SECRET ??= "test-auth-secret-for-share-links";
    process.env.PUBLIC_API_BASE_URL ??= "https://yed.example";
    const big = Buffer.alloc(5 * 1024 * 1024 + 10, 1);
    const staged = await stageComposioFiles({
      deps: {
        ...deps([]),
        readFile: () =>
          Promise.resolve({
            contentType: "application/pdf",
            data: big,
          }),
      },
      payload: { file_to_upload: handle },
      toolName: "GOOGLEDRIVE_UPLOAD_FILE",
      userId: "user-1",
    });
    assert.equal(staged.input.file_to_upload, undefined);
    assert.match(String(staged.input.body), /api\/files\/share/);
    assert.match(staged.fallbackNote ?? "", /too large to attach/);
  });

  it("leaves search tools unchanged so staging stays after approval", async () => {
    const payload = { query: "send email" };
    const staged = await stageComposioFiles({
      deps: deps([]),
      payload,
      toolName: "COMPOSIO_SEARCH_TOOLS",
      userId: "user-1",
    });
    assert.deepEqual(staged.input, payload);
  });
});
