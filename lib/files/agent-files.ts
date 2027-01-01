import "server-only";

import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import {
  type AgentFileMediaType,
  decodeAgentFileContent,
  MAX_AGENT_FILE_BYTES,
  normalizeAgentFileName,
} from "@/lib/files/agent-file-rules";
import { fileHandleFor } from "@/lib/files/handles";
import { ownedFileUrl, ownedFolder } from "@/lib/files/uploads";

// Files the agent creates are stored in the private blob store, under the owner's
// folder, and served only to that owner. The id prefix keeps two files with the
// same name apart.

export type StoredAgentFile = {
  handle: string;
  mediaType: string;
  name: string;
  pathname: string;
  size: number;
  url: string;
};

export function storeAgentFile(input: {
  content: string;
  encoding: "base64" | "text";
  mediaType: AgentFileMediaType;
  name: string;
  userId: string;
}): Promise<StoredAgentFile> {
  const name = normalizeAgentFileName(input.name, input.mediaType);
  const data = decodeAgentFileContent(input);
  return storeAgentBytes({
    data,
    mediaType: input.mediaType,
    name,
    userId: input.userId,
  });
}

// Stores bytes the agent already produced, including a sandbox file copied out
// so a later tool can attach it by handle.
export async function storeAgentBytes(input: {
  data: Buffer;
  mediaType: string;
  name: string;
  userId: string;
}): Promise<StoredAgentFile> {
  if (input.data.byteLength === 0) {
    throw new Error("The file is empty.");
  }
  if (input.data.byteLength > MAX_AGENT_FILE_BYTES) {
    throw new Error("The file is larger than 10 MB.");
  }
  const mediaType = input.mediaType.includes("/")
    ? input.mediaType
    : "application/octet-stream";
  const pathname = `${ownedFolder("agent-files", input.userId)}${randomUUID()}-${input.name}`;
  await put(pathname, new Blob([input.data], { type: mediaType }), {
    access: "private",
    contentType: mediaType,
  });
  return {
    handle: fileHandleFor(pathname),
    mediaType,
    name: input.name,
    pathname,
    size: input.data.byteLength,
    url: ownedFileUrl(pathname),
  };
}
