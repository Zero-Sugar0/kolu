import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { workspacePath } from "@/lib/ai/tools/sandbox";
import { parseAgentBlocks } from "@/lib/documents/block-schema";
import { markdownToBlocks } from "@/lib/documents/markdown-blocks";
import type { DocumentModel } from "@/lib/documents/model";
import { validateDocument } from "@/lib/documents/model";
import { loadImage } from "@/lib/documents/pdf-engine";
import { resolveTableSources } from "@/lib/documents/table-source";
import { MAX_AGENT_FILE_BYTES } from "@/lib/files/agent-file-rules";
import { type StoredAgentFile, storeAgentFile } from "@/lib/files/agent-files";
import { getOwnedSandbox } from "@/lib/sandbox/workspaces";
import type { ChatMessage } from "@/lib/types";

// The steps every document tool shares: read the blocks, read the sandbox files behind any table,
// check the result, then store the file and attach it to the reply.

type DocumentInput = {
  accent: string;
  blocks?: unknown;
  companyAddress?: string;
  companyContact?: string;
  companyName?: string;
  contents?: boolean;
  cover?: boolean;
  footer?: string;
  header?: string;
  kind: DocumentModel["kind"];
  logo?: string;
  markdown?: string;
  subtitle?: string;
  title: string;
};

export async function prepareDocument(
  input: DocumentInput,
  userId: string
): Promise<DocumentModel> {
  const blockSource =
    input.markdown?.trim() && !input.blocks
      ? markdownToBlocks(input.markdown)
      : input.blocks;
  const parsed = parseAgentBlocks(blockSource, input.footer);
  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors.join(" "));
  }
  // Tables with a source file read their rows from the sandbox, with the same owner check and
  // size limit as sending a file.
  const resolved = await resolveTableSources(parsed.blocks, async (source) => {
    const { sandbox } = await getOwnedSandbox(userId, source.sandboxId);
    return sandbox.fs.readBytes(workspacePath(source.sandboxPath), {
      maxResponseBytes: MAX_AGENT_FILE_BYTES,
    });
  });
  if (resolved.errors.length > 0) {
    throw new Error(
      `Fix these tables and try again: ${resolved.errors.join(" ")}`
    );
  }
  const doc: DocumentModel = {
    accent: input.accent,
    blocks: resolved.blocks,
    contents: input.contents,
    cover: input.cover,
    footer: parsed.footer,
    header: input.header,
    kind: input.kind,
    letterhead:
      input.companyName || input.companyAddress || input.companyContact
        ? {
            address: input.companyAddress,
            contact: input.companyContact,
            name: input.companyName,
          }
        : undefined,
    logo: input.logo,
    subtitle: input.subtitle,
    title: input.title,
  };
  const errors = validateDocument(doc);
  if (errors.length > 0) {
    throw new Error(`The document is not valid: ${errors.join(" ")}`);
  }
  return doc;
}

export function fileNameFor(title: string, extension: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "document"}${extension}`;
}

export async function deliverDocument({
  bytes,
  dataStream,
  logoUrl,
  mediaType,
  name,
  onFile,
  userId,
}: {
  bytes: Buffer;
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  // A small copy of the document's logo, shown on the file's card in the chat.
  logoUrl?: string;
  mediaType:
    | "application/pdf"
    | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  name: string;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}): Promise<StoredAgentFile> {
  const file = await storeAgentFile({
    content: bytes.toString("base64"),
    encoding: "base64",
    mediaType,
    name,
    userId,
  });
  dataStream?.write({
    mediaType: file.mediaType,
    providerMetadata: logoUrl ? { yed: { logoUrl } } : undefined,
    type: "file",
    url: file.url,
  });
  onFile?.(file);
  return file;
}

// Stores a copy of the document's logo, so the file's card can show it. Nothing is stored when the
// agent gave no logo, so a document without one is shown without a logo.
export async function storeLogoPreview(
  doc: DocumentModel,
  userId: string,
  baseName: string
): Promise<string | undefined> {
  if (!doc.logo) {
    return;
  }
  const loaded = await loadImage(doc.logo, "logo");
  const preview =
    loaded.kind === "svg" ? (loaded.png ?? loaded.bytes) : loaded.bytes;
  const extension = loaded.kind === "jpeg" ? "jpg" : "png";
  const file = await storeAgentFile({
    content: Buffer.from(preview).toString("base64"),
    encoding: "base64",
    mediaType: extension === "png" ? "image/png" : "image/jpeg",
    name: `${baseName}-logo.${extension}`,
    userId,
  });
  return file.url;
}
