import "server-only";

import type { ToolSet } from "ai";
import { createShareUrl } from "@/lib/files/share-links";
import { ownedPathnameFromUrl, readOwnedFile } from "@/lib/files/uploads";

// Lets any tool use a file the person sent or the agent stored, without the bytes
// passing through the model. A string value written as "stored-file:<url>" is
// replaced, just before the tool runs, with the file's content: text for text
// and JSON files, base64 for everything else. Only the owner's own files resolve.
export const STORED_FILE_PREFIX = "stored-file:";

// "stored-url:<url>" becomes a short-lived public link to the same file, for tools
// that must fetch a URL themselves. The bytes never pass through the model.
export const STORED_URL_PREFIX = "stored-url:";

export function storedFileRef(url: string): string {
  return `${STORED_FILE_PREFIX}${url}`;
}

export type StoredRead = (
  pathname: string
) => Promise<{ contentType: string; data: Buffer } | null>;

function isTextType(contentType: string): boolean {
  return contentType.startsWith("text/") || contentType === "application/json";
}

export async function resolveStoredFileRefs(
  value: unknown,
  userId: string,
  read: StoredRead = readOwnedFile
): Promise<unknown> {
  if (typeof value === "string") {
    if (value.startsWith(STORED_URL_PREFIX)) {
      return createShareUrl(value.slice(STORED_URL_PREFIX.length), userId);
    }
    if (!value.startsWith(STORED_FILE_PREFIX)) {
      return value;
    }
    const pathname = ownedPathnameFromUrl(
      value.slice(STORED_FILE_PREFIX.length),
      userId
    );
    if (!pathname) {
      throw new Error("Only files you sent or stored can be used this way.");
    }
    const stored = await read(pathname);
    if (!stored) {
      throw new Error("That stored file could not be read.");
    }
    return isTextType(stored.contentType)
      ? stored.data.toString("utf8")
      : stored.data.toString("base64");
  }
  if (Array.isArray(value)) {
    return Promise.all(
      value.map((item) => resolveStoredFileRefs(item, userId, read))
    );
  }
  if (value !== null && typeof value === "object") {
    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [
        key,
        await resolveStoredFileRefs(item, userId, read),
      ])
    );
    return Object.fromEntries(entries);
  }
  return value;
}

// Wraps every tool so its input has stored-file references resolved before it runs.
export function withStoredFileRefs<T extends ToolSet>(
  tools: T,
  userId: string
): T {
  const wrapped = Object.entries(tools).map(([name, definition]) => {
    const { execute } = definition as {
      execute?: (input: unknown, options: unknown) => unknown;
    };
    if (!execute || isComposioToolName(name)) {
      return [name, definition];
    }
    return [
      name,
      {
        ...definition,
        execute: async (input: unknown, options: unknown) =>
          execute(await resolveStoredFileRefs(input, userId), options),
      },
    ];
  });
  return Object.fromEntries(wrapped) as T;
}

// Composio file fields keep handles and stored-file refs. The staging bridge
// uploads those bytes; converting them to base64 here would break the attach.
export function isComposioToolName(name: string): boolean {
  return name.startsWith("COMPOSIO_") || /^[A-Z0-9]+_[A-Z0-9_]+$/.test(name);
}
