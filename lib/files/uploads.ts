import "server-only";

import { get } from "@vercel/blob";
import type { ChatMessage } from "@/lib/types";

// Uploads live in a private blob store. Each owner's files sit under their own
// folder, and are served only to that owner through /api/files.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const FILES_ROUTE = `${BASE_PATH}/api/files/`;
const MAX_BYTES = 5 * 1024 * 1024;

export function uploadFolder(userId: string) {
  return `uploads/${userId}/`;
}

// The URL a chat message keeps for an upload. Only the owner's session can open it.
export function uploadUrl(pathname: string) {
  return `${FILES_ROUTE}${pathname}`;
}

// The blob pathname for a route path, when it is safely inside this owner's folder.
export function ownedPathname(routePath: string, userId: string) {
  const pathname = routePath
    .split("/")
    .map((part) => decodeURIComponent(part))
    .join("/");
  if (
    !pathname.startsWith(uploadFolder(userId)) ||
    pathname.split("/").some((part) => part === "" || part === "..")
  ) {
    return null;
  }
  return pathname;
}

// The model cannot fetch a private URL, so the server reads each upload the
// owner attached and sends the bytes instead. The stored message is unchanged.
export function inlineUploadedFiles(
  messages: ChatMessage[],
  userId: string
): Promise<ChatMessage[]> {
  return Promise.all(
    messages.map(async (message) => ({
      ...message,
      parts: await Promise.all(
        message.parts.map(async (part) => {
          if (part.type !== "file" || !part.url.startsWith(FILES_ROUTE)) {
            return part;
          }
          const pathname = ownedPathname(
            part.url.slice(FILES_ROUTE.length),
            userId
          );
          const bytes = pathname ? await readUpload(pathname) : null;
          if (!bytes) {
            return {
              text: "[An attachment could not be read.]",
              type: "text" as const,
            };
          }
          return {
            ...part,
            url: `data:${bytes.contentType};base64,${bytes.base64}`,
          };
        })
      ),
    }))
  );
}

async function readUpload(pathname: string) {
  try {
    const result = await get(pathname, { access: "private" });
    if (result?.statusCode !== 200) {
      return null;
    }
    const buffer = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (buffer.byteLength > MAX_BYTES) {
      return null;
    }
    return {
      base64: buffer.toString("base64"),
      contentType: result.blob.contentType,
    };
  } catch {
    return null;
  }
}
