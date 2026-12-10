import "server-only";

import { ownedPathnameFromUrl, readOwnedFile } from "@/lib/files/uploads";

// Lets an external tool receive a file the person stored, without the bytes passing
// through the model. A body value written as {"$file": "<url>"} is replaced with the
// file's content as base64. Only the owner's own stored files are allowed.
export const FILE_REF_KEY = "$file";

export type FileReader = (pathname: string) => Promise<{ data: Buffer } | null>;

function fileRefUrl(value: unknown): string | null {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    typeof (value as Record<string, unknown>)[FILE_REF_KEY] === "string"
  ) {
    return (value as Record<string, string>)[FILE_REF_KEY];
  }
  return null;
}

export async function inlineStoredFiles(
  body: unknown,
  userId: string,
  read: FileReader = readOwnedFile
): Promise<unknown> {
  const url = fileRefUrl(body);
  if (url !== null) {
    const pathname = ownedPathnameFromUrl(url, userId);
    if (!pathname) {
      throw new Error('Only files you stored can be sent with {"$file": url}.');
    }
    const stored = await read(pathname);
    if (!stored) {
      throw new Error("That stored file could not be read.");
    }
    return stored.data.toString("base64");
  }
  if (Array.isArray(body)) {
    return Promise.all(
      body.map((item) => inlineStoredFiles(item, userId, read))
    );
  }
  if (body !== null && typeof body === "object") {
    const entries = await Promise.all(
      Object.entries(body).map(async ([key, value]) => [
        key,
        await inlineStoredFiles(value, userId, read),
      ])
    );
    return Object.fromEntries(entries);
  }
  return body;
}
