import {
  isOwnedFileUrl,
  ownedPathname,
  ownedPathnameFromUrl,
} from "@/lib/files/uploads";

// Every stored file the agent can reuse is named by an owner-scoped handle.
// The handle is the blob pathname, so no extra table is needed. Only a path
// inside this owner's folders resolves.

export const FILE_HANDLE_PREFIX = "file:";

export function fileHandleFor(pathname: string): string {
  return `${FILE_HANDLE_PREFIX}${pathname}`;
}

export function isFileHandle(value: string): boolean {
  return value.startsWith(FILE_HANDLE_PREFIX);
}

export function pathnameFromHandle(
  handle: string,
  userId: string
): string | null {
  if (!isFileHandle(handle)) {
    return null;
  }
  return ownedPathname(handle.slice(FILE_HANDLE_PREFIX.length), userId);
}

// Accepts a handle, a stored-file:/stored-url: reference, or a Yed app file
// link. Returns the owner's pathname, or null when the value is not one of
// those forms. A foreign owner's file returns null so the caller can refuse it.
export function ownedPathnameFromFileRef(
  value: string,
  userId: string
): string | null {
  const trimmed = value.trim();
  if (isFileHandle(trimmed)) {
    return pathnameFromHandle(trimmed, userId);
  }
  if (trimmed.startsWith("stored-file:")) {
    return ownedPathnameFromUrl(trimmed.slice("stored-file:".length), userId);
  }
  if (trimmed.startsWith("stored-url:")) {
    return ownedPathnameFromUrl(trimmed.slice("stored-url:".length), userId);
  }
  if (isOwnedFileUrl(trimmed)) {
    return ownedPathnameFromUrl(trimmed, userId);
  }
  const filesIndex = trimmed.indexOf("/api/files/");
  if (filesIndex >= 0) {
    return ownedPathnameFromUrl(trimmed.slice(filesIndex), userId);
  }
  return null;
}

export function looksLikeFileRef(value: string): boolean {
  const trimmed = value.trim();
  return (
    isFileHandle(trimmed) ||
    trimmed.startsWith("stored-file:") ||
    trimmed.startsWith("stored-url:") ||
    isOwnedFileUrl(trimmed) ||
    trimmed.includes("/api/files/")
  );
}

export function fileNamesFromPayload(payload: unknown): string[] {
  const names = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value === "string" && looksLikeFileRef(value)) {
      names.add(fileNameFromPathname(value.replace(/^file:/, "")));
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    if (value && typeof value === "object") {
      for (const nested of Object.values(value)) {
        visit(nested);
      }
    }
  };
  visit(payload);
  return [...names];
}

export function fileNameFromPathname(pathname: string): string {
  const base = pathname.split("/").pop() ?? "file";
  return (
    base.replace(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,
      ""
    ) || "file"
  );
}
