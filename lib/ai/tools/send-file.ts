import { tool, type UIMessageStreamWriter } from "ai";
import { z } from "zod";
import {
  AGENT_FILE_MEDIA_TYPES,
  type AgentFileMediaType,
} from "@/lib/files/agent-file-rules";
import { type StoredAgentFile, storeAgentFile } from "@/lib/files/agent-files";
import type { ChatMessage } from "@/lib/types";

// Lets the agent create a file and send it to the person. The same tool serves
// both surfaces: on the web the file is added to the reply as a file part, and in
// a channel the caller collects it and the bot delivers it.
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
      "Create a file and send it to the person. Use text/plain, text/markdown, text/csv or application/json for text, and application/pdf with base64 content for a PDF. The file is attached to the reply and delivered to the person's connected channels as well.",
    execute: async ({ content, encoding, mediaType, name }) => {
      const file = await storeAgentFile({
        content,
        encoding,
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
      return { name: file.name, ok: true, size: file.size };
    },
    inputSchema: z.object({
      content: z.string().min(1).describe("The file's content."),
      encoding: z
        .enum(["text", "base64"])
        .default("text")
        .describe("base64 for PDF and other binary content, otherwise text."),
      mediaType: z.enum(AGENT_FILE_MEDIA_TYPES),
      name: z
        .string()
        .min(1)
        .max(120)
        .describe("A short name, without the extension."),
    }),
  });
}
