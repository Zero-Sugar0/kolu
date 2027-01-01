import { appBaseUrl } from "@/lib/voice/env";

// Twilio signs the public URL it requested. Behind a proxy, request.url can be
// localhost, so verification uses the same public origin the callbacks were
// registered with, plus the path and query of this request.
export function twilioCallbackUrl(request: Request): string {
  const incoming = new URL(request.url);
  try {
    return `${appBaseUrl()}${incoming.pathname}${incoming.search}`;
  } catch {
    return request.url;
  }
}
