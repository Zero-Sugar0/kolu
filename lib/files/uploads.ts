import "server-only";

import { get } from "@vercel/blob";
import type { ChatMessage } from "@/lib/types";

// Every file the app keeps lives in one private blob store, under its owner's
// folder. Files are served only to that owner through /api/files, never by a
// public link.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const FILES_ROUTE = `${BASE_PATH}/api/files/`;

export const OWNED_FOLDERS = ["uploads", "agent-files", "channels"] as const;
export type OwnedFolder = (typeof OWNED_FOLDERS)[number];

// The largest file the app stores or reads back.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// The model receives at most this many files, and this many bytes, per request.
// Each file is sent as base64, so the request grows by about a third more than
// the bytes. Older files are described in text rather than sent again.
export const MAX_INLINE_FILES = 6;
export const MAX_INLINE_BYTES = 12 * 1024 * 1024;

export function ownedFolder(folder: OwnedFolder, userId: string) {
  return `${folder}/${userId}/`;
}

export function uploadFolder(userId: string) {
  return ownedFolder("uploads", userId);
}

// The URL a chat message keeps for a stored file. Only the owner's session can open it.
export function ownedFileUrl(pathname: string) {
  return `${FILES_ROUTE}${pathname}`;
}

export function isOwnedFileUrl(url: string) {
  return url.startsWith(FILES_ROUTE);
}

// The blob pathname behind a stored file URL, for a server that reads the file
// itself (a channel delivering the agent's file).
export function ownedPathnameFromUrl(url: string, userId: string) {
  if (!isOwnedFileUrl(url)) {
    return null;
  }
  return ownedPathname(url.slice(FILES_ROUTE.length), userId);
}

// The blob pathname for a route path, when it is safely inside this owner's folders.
export function ownedPathname(routePath: string, userId: string) {
  try {
    const pathname = routePath
      .split("/")
      .map((part) => decodeURIComponent(part))
      .join("/");
    const inOwnFolder = OWNED_FOLDERS.some((folder) =>
      pathname.startsWith(ownedFolder(folder, userId))
    );
    if (
      !inOwnFolder ||
      pathname.split("/").some((part) => part === "" || part === "..")
    ) {
      return null;
    }
    return pathname;
  } catch {
    return null;
  }
}

// Reads a stored file as bytes. Returns null when it is missing, unreadable or too large.
export async function readOwnedFile(pathname: string) {
  try {
    const result = await get(pathname, { access: "private" });
    if (result?.statusCode !== 200) {
      return null;
    }
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (data.byteLength > MAX_FILE_BYTES) {
      return null;
    }
    return { contentType: result.blob.contentType, data };
  } catch {
    return null;
  }
}

// Decides which files fit the per-request limits. Input is sizes, newest first, and
// the result marks each file as included. Pure, so the budget is tested directly.
export function withinInlineBudget(
  sizes: number[],
  maxFiles = MAX_INLINE_FILES,
  maxBytes = MAX_INLINE_BYTES
): boolean[] {
  let total = 0;
  return sizes.map((size, index) => {
    if (index >= maxFiles || total + size > maxBytes) {
      return false;
    }
    total += size;
    return true;
  });
}

// Reads the owner's files named by URL and returns a data URL for each one the model
// can see. Newest files come first in `urls`, so they win the budget. A null value
// means the file could not be read; a missing key means it was left out for size.
export async function inlineFileUrls(
  urls: string[],
  userId: string
): Promise<Map<string, string | null>> {
  const candidates = [...new Set(urls)]
    .filter((url) => isOwnedFileUrl(url))
    .slice(0, MAX_INLINE_FILES);
  const loaded = await Promise.all(
    candidates.map(async (url) => {
      const pathname = ownedPathname(url.slice(FILES_ROUTE.length), userId);
      return { file: pathname ? await readOwnedFile(pathname) : null, url };
    })
  );
  const included = withinInlineBudget(
    loaded.map(({ file }) => file?.data.byteLength ?? 0)
  );
  const result = new Map<string, string | null>();
  loaded.forEach(({ file, url }, index) => {
    if (!file) {
      result.set(url, null);
    } else if (included[index]) {
      result.set(
        url,
        `data:${file.contentType};base64,${file.data.toString("base64")}`
      );
    }
  });
  return result;
}

const OMITTED_TEXT =
  "[An earlier attachment is not included, to keep this chat within the model's limits. Ask the person to send it again if it is needed.]";
const UNREADABLE_TEXT = "[An attachment could not be read.]";

// Replaces the owner's file links with bytes for the model. The stored message is
// unchanged. The caller trims the history first, so only recent messages reach this point.
export async function inlineUploadedFiles(
  messages: ChatMessage[],
  userId: string
): Promise<ChatMessage[]> {
  // Files from the user's messages go to the model as bytes, newest message first,
  // within the per-request budget. A file the budget leaves out is described by
  // name and reference, so the model can still pass it to a tool. Earlier turns
  // keep their images in view while the conversation goes on.
  let latest = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") {
      latest = index;
      break;
    }
  }
  const urls: string[] = [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role !== "user") {
      continue;
    }
    for (const part of messages[index].parts) {
      if (part.type === "file" && isOwnedFileUrl(part.url)) {
        urls.push(part.url);
      }
    }
  }
  const inlined = await inlineFileUrls(urls, userId);
  return messages.map((message, index) => ({
    ...message,
    parts: message.parts.flatMap((part) => {
      if (part.type !== "file" || !isOwnedFileUrl(part.url)) {
        return [part];
      }
      const reference = `[Attachment: ${part.filename ?? "file"} (${part.mediaType}). Handle: file:${ownedPathnameFromUrl(part.url, userId) ?? ""}. Pass "stored-file:${part.url}" where a tool needs its content, or "stored-url:${part.url}" where a tool needs a public link. To attach it in a connected app, pass the handle in the attachment field.]`;
      const data = inlined.get(part.url);
      if (data === null) {
        return [{ text: UNREADABLE_TEXT, type: "text" as const }];
      }
      if (data === undefined) {
        const text =
          index === latest
            ? OMITTED_TEXT
            : `[Earlier attachment: ${part.filename ?? "file"} (${part.mediaType}). Handle: file:${ownedPathnameFromUrl(part.url, userId) ?? ""}. Not included in this turn. Pass "stored-file:${part.url}" where a tool needs its content, or "stored-url:${part.url}" where a tool needs a public link. To attach it in a connected app, pass the handle in the attachment field.]`;
        return [{ text, type: "text" as const }];
      }
      // The bytes go to the model, and the reference stays so tools can use the file too.
      return [
        { text: reference, type: "text" as const },
        { ...part, url: data },
      ];
    }),
  }));
}
