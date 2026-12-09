import Image from "next/image";
import { type AgentFile, isImageFile } from "@/lib/files/agent-file-view";
import { DownloadIcon } from "./icons";

// A file the agent sent with its reply. An image opens full size, and any file
// downloads. Both are plain links, so they work without any extra state.
export function AgentFileCard({ file }: { file: AgentFile }) {
  if (isImageFile(file)) {
    return (
      <a
        className="block w-fit max-w-full overflow-hidden rounded-xl border border-border/40 bg-muted"
        data-testid="agent-file"
        download={file.name}
        href={file.url}
        rel="noopener noreferrer"
        target="_blank"
        title={`Open or download ${file.name}`}
      >
        <Image
          alt={file.name}
          className="h-auto max-h-80 w-auto max-w-full object-contain"
          height={320}
          src={file.url}
          unoptimized
          width={320}
        />
      </a>
    );
  }
  return (
    <a
      className="flex w-fit max-w-full items-center gap-3 rounded-xl border border-border/40 bg-muted px-3 py-2 text-sm transition-colors hover:bg-accent"
      data-testid="agent-file"
      download={file.name}
      href={file.url}
      rel="noopener noreferrer"
      target="_blank"
      title={`Open or download ${file.name}`}
    >
      <DownloadIcon size={16} />
      <span className="min-w-0 truncate">{file.name}</span>
      <span className="shrink-0 text-muted-foreground text-xs">
        {file.mediaType ?? "file"}
      </span>
    </a>
  );
}

// Downloads every file of a reply, one after another.
export function downloadAgentFiles(files: AgentFile[]): void {
  for (const file of files) {
    const link = document.createElement("a");
    link.href = file.url;
    link.download = file.name;
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
