import "server-only";

import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import {
  type AgentFileMediaType,
  decodeAgentFileContent,
  normalizeAgentFileName,
} from "@/lib/files/agent-file-rules";

// Files the agent creates are stored in Vercel Blob, the same store as uploads.
// The id prefix keeps two files with the same name apart.

export type StoredAgentFile = {
  mediaType: AgentFileMediaType;
  name: string;
  size: number;
  url: string;
};

export async function storeAgentFile(input: {
  content: string;
  encoding: "base64" | "text";
  mediaType: AgentFileMediaType;
  name: string;
}): Promise<StoredAgentFile> {
  const name = normalizeAgentFileName(input.name, input.mediaType);
  const data = decodeAgentFileContent(input);
  const blob = await put(
    `agent-files/${randomUUID()}-${name}`,
    new Blob([data], { type: input.mediaType }),
    { access: "public", contentType: input.mediaType }
  );
  return {
    mediaType: input.mediaType,
    name,
    size: data.byteLength,
    url: blob.url,
  };
}
