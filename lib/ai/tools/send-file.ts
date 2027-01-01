import { tool, type UIMessageStreamWriter } from "ai";
import { z } from "zod";
import { workspacePath } from "@/lib/ai/tools/sandbox";
import {
  AGENT_FILE_MEDIA_TYPES,
  type AgentFileMediaType,
  MAX_AGENT_FILE_BYTES,
} from "@/lib/files/agent-file-rules";
import { type StoredAgentFile, storeAgentFile } from "@/lib/files/agent-files";
import { storedFileResult } from "@/lib/files/file-result";
import { getOwnedSandbox } from "@/lib/sandbox/workspaces";
import type { ChatMessage } from "@/lib/types";

// Lets the agent create a file and send it to the person. The same tool serves
// both surfaces: on the web the file is added to the reply as a file part, and in
// a channel the caller collects it and the bot delivers it.
//
// The file can come from the message itself, or from a file the agent wrote in
// its sandbox. A sandbox file is read here, so its bytes never pass through the
// model. A PDF or other binary file is read as bytes and stored as they are.
export function createSendFileTool({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}) {
  return tool({
    description:
      "Create a file and send it to the person. Use text/plain, text/markdown, text/csv or application/json for text, application/pdf for a PDF, and image/png, image/jpeg, image/webp or image/gif for an image. Binary files (PDF and images) need encoding base64. For a file you wrote in your sandbox, pass sandboxId and sandboxPath instead of content; the file is read from the sandbox and not sent through you. The file is attached to the reply and delivered to the person's connected channels as well. The result includes the file's handle and url. To attach a file you made, pass its file handle in the connected-app tool's attachment field; the system uploads it. For other tools, pass the string 'stored-file:' followed by that url where a value expects the file's content, or 'stored-url:' followed by that url where a tool needs a public link that lasts one hour.",
    execute: async ({
      content,
      encoding,
      mediaType,
      name,
      sandboxId,
      sandboxPath,
    }) => {
      let body = content;
      let bodyEncoding: "base64" | "text" = encoding;

      if (sandboxPath) {
        if (!sandboxId) {
          throw new Error("sandboxPath needs the sandboxId it lives in.");
        }
        const { sandbox } = await getOwnedSandbox(userId, sandboxId);
        // The read is capped at the agent file limit, so a huge file is refused
        // before it is loaded into memory.
        const bytes = await sandbox.fs.readBytes(workspacePath(sandboxPath), {
          maxResponseBytes: MAX_AGENT_FILE_BYTES,
        });
        if (bytes.byteLength === 0) {
          throw new Error(`The sandbox file ${sandboxPath} is empty.`);
        }
        body = Buffer.from(bytes).toString("base64");
        bodyEncoding = "base64";
      }

      if (!body) {
        throw new Error(
          "Give the file's content, or the sandboxId and sandboxPath of the file to send."
        );
      }

      const file = await storeAgentFile({
        content: body,
        encoding: bodyEncoding,
        mediaType: mediaType as AgentFileMediaType,
        name,
        userId,
      });
      dataStream?.write({
        mediaType: file.mediaType,
        type: "file",
        url: file.url,
      });
      onFile?.(file);
      return storedFileResult(file);
    },
    inputSchema: z.object({
      content: z
        .string()
        .optional()
        .describe(
          "The file's content. Leave it out when sending a sandbox file."
        ),
      encoding: z
        .enum(["text", "base64"])
        .default("text")
        .describe("base64 for binary content, otherwise text."),
      mediaType: z.enum(AGENT_FILE_MEDIA_TYPES),
      name: z
        .string()
        .min(1)
        .max(120)
        .describe("A short name, without the extension."),
      sandboxId: z
        .uuid()
        .optional()
        .describe("The sandboxId the file was written in."),
      sandboxPath: z
        .string()
        .min(1)
        .optional()
        .describe("The file's path inside /workspace in that sandbox."),
    }),
  });
}
