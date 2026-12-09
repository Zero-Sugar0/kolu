// What the chat shows for a file the agent sent. Kept free of UI code so it can be tested.

export type AgentFile = {
  mediaType?: string;
  name: string;
  url: string;
};

export function agentFileName(url: string, filename?: string): string {
  if (filename) {
    return filename;
  }
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : "file";
  } catch {
    return "file";
  }
}

export function isImageFile(file: AgentFile): boolean {
  return file.mediaType?.startsWith("image/") ?? false;
}
