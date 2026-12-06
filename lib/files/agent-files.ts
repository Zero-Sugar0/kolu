import "server-only";

import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import {
  type AgentFileMediaType,
  decodeAgentFileContent,
  normalizeAgentFileName,
} from "@/lib/files/agent-file-rules";
import { ownedFileUrl, ownedFolder } from "@/lib/files/uploads";

// Files the agent creates are stored in the private blob store, under the owner's
// folder, and served only to that owner. The id prefix keeps two files with the
// same name apart.

export type StoredAgentFile = {
  mediaType: AgentFileMediaType;
  name: string;
  pathname: string;
  size: number;
  url: string;
};

export async function storeAgentFile(input: {
  content: string;
  encoding: "base64" | "text";
  mediaType: AgentFileMediaType;
  name: string;
  userId: string;
}): Promise<StoredAgentFile> {
  const name = normalizeAgentFileName(input.name, input.mediaType);
  const data = decodeAgentFileContent(input);
  const pathname = `${ownedFolder("agent-files", input.userId)}${randomUUID()}-${name}`;
  await put(pathname, new Blob([data], { type: input.mediaType }), {
    access: "private",
    contentType: input.mediaType,
  });
  return {
    mediaType: input.mediaType,
    name,
    pathname,
    size: data.byteLength,
    url: ownedFileUrl(pathname),
  };
}
