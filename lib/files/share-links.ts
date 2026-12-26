import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/secret";
import {
  OWNED_FOLDERS,
  ownedPathname,
  ownedPathnameFromUrl,
} from "@/lib/files/uploads";
import { appBaseUrl } from "@/lib/voice/env";

// A short-lived public link to one of the owner's stored files. It is for tools
// that must fetch a URL themselves (a publishing API, for example). The link is
// signed, so it cannot be changed to point at another file, and it stops working
// after the time it names.
export const SHARE_LINK_SECONDS = 60 * 60;
const SHARE_ROUTE = "api/files/share/";

function secret(): string {
  const key = getAuthSecret();
  if (!key) {
    throw new Error("AUTH_SECRET is required to share files.");
  }
  return key;
}

export function signShareLink(pathname: string, expires: number): string {
  return createHmac("sha256", secret())
    .update(`${pathname}\n${expires}`)
    .digest("base64url");
}

export function verifyShareLink(
  pathname: string,
  expires: number,
  signature: string,
  now = Math.floor(Date.now() / 1000)
): boolean {
  if (!Number.isFinite(expires) || expires < now) {
    return false;
  }
  const expected = Buffer.from(signShareLink(pathname, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// The blob pathname a share route may serve, when it names an owned folder.
export function sharedPathname(path: string): string | null {
  const [folder, owner] = path.split("/");
  if (!OWNED_FOLDERS.some((name) => name === folder) || !owner) {
    return null;
  }
  return ownedPathname(path, owner);
}

// Turns a stored file URL into a short-lived public link for this owner's file.
export function createShareUrl(storedUrl: string, userId: string): string {
  const pathname = ownedPathnameFromUrl(storedUrl, userId);
  if (!pathname) {
    throw new Error("Only files you sent or stored can be shared.");
  }
  const expires = Math.floor(Date.now() / 1000) + SHARE_LINK_SECONDS;
  const signature = signShareLink(pathname, expires);
  const query = new URLSearchParams({
    exp: String(expires),
    sig: signature,
  });
  const encoded = pathname.split("/").map(encodeURIComponent).join("/");
  return `${appBaseUrl()}/${SHARE_ROUTE}${encoded}?${query.toString()}`;
}
