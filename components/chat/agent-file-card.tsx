import {
  FileCodeIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
} from "lucide-react";
import Image from "next/image";
import {
  type AgentFile,
  displayName,
  type FileKind,
  fileKind,
  isImageFile,
} from "@/lib/files/agent-file-view";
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
  const kind = fileKind(file.mediaType);
  const Icon =
    kind.tone === "sheet"
      ? FileSpreadsheetIcon
      : kind.tone === "pdf" || kind.tone === "word"
        ? FileTextIcon
        : kind.tone === "data"
          ? FileCodeIcon
          : FileIcon;
  return (
    <a
      className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm transition-colors hover:bg-accent"
      data-testid="agent-file"
      download={file.name}
      href={file.url}
      rel="noopener noreferrer"
      target="_blank"
      title={`Open or download ${file.name}`}
    >
      {file.logoUrl ? (
        // The document's own logo, across the top of its card.
        <span className="flex h-20 items-center justify-center border-border/60 border-b bg-muted/50 px-6">
          {/* biome-ignore lint/performance/noImgElement: a stored logo of any size */}
          <img
            alt=""
            className="max-h-14 max-w-[60%] object-contain"
            src={file.logoUrl}
          />
        </span>
      ) : null}
      <span className="flex items-center gap-3 px-3.5 py-3">
        {file.logoUrl ? null : (
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TONE[kind.tone]}`}
          >
            <Icon aria-hidden className="size-5" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-sm">
            {displayName(file.name)}
          </span>
          <span className="block truncate text-muted-foreground text-xs">
            {kind.category} · {kind.label}
          </span>
        </span>
        <span className="shrink-0 text-muted-foreground">
          <DownloadIcon size={18} />
        </span>
      </span>
    </a>
  );
}

// The colour of each kind's icon tile: red for PDF, blue for Word, green for spreadsheets.
const TONE: Record<FileKind["tone"], string> = {
  data: "bg-muted text-foreground",
  generic: "bg-muted text-foreground",
  pdf: "bg-red-500/10 text-red-600 dark:text-red-400",
  sheet: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  text: "bg-muted text-foreground",
  word: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
};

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
