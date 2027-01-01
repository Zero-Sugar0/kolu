import type { StoredAgentFile } from "@/lib/files/agent-files";

export function storedFileResult(file: StoredAgentFile) {
  return {
    handle: file.handle,
    mediaType: file.mediaType,
    mimetype: file.mediaType,
    name: file.name,
    ok: true as const,
    size: file.size,
    url: file.url,
  };
}
