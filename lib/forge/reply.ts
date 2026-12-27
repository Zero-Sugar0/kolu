import { downloadsOf } from "@/lib/forge/result";
import { clip, publicErrorBody, type Reply } from "@/lib/forge/sdk";

function guidanceFor(reply: Reply): string | undefined {
  const notes: string[] = [];
  if (reply.status === 451) {
    notes.push(
      "This person opted out. Do not retry the same person with another provider."
    );
  }
  if (reply.status === 409) {
    notes.push(
      "The original call is still running. Retry with the same idempotency key after Retry-After."
    );
  }
  if (reply.status === 410) {
    notes.push(
      "The first call may already have been charged and its answer was not kept. Read the stored call record before paying for a new call."
    );
  }
  if (reply.resultState === "empty") {
    notes.push(
      "The provider found no match. Report the charge; a miss can still be billed."
    );
  }
  if (reply.upstreamFailed) {
    notes.push("The provider reported a failure inside a successful response.");
  }
  if (reply.servedVia === "own-key-fallback") {
    notes.push(
      "The team's own key failed and the catalog key served this call, so it was billed. The team's key needs attention."
    );
  }
  if (reply.cacheHit) {
    notes.push("This answer came from the catalog cache.");
  }
  if (reply.optedOutRows && reply.optedOutRows > 0) {
    notes.push(
      "Some opted-out rows were removed. Page with the provider cursor, not by counting rows."
    );
  }
  return notes.length > 0 ? notes.join(" ") : undefined;
}

export function forgeReplyForAgent(reply: Reply) {
  const downloads = downloadsOf(reply.body);
  const guidance = guidanceFor(reply);
  return {
    asyncTask: reply.asyncDescriptor
      ? {
          callId: reply.callId,
          hint: "This is a running task. Call forgeWatchTask with the callId to have the result posted to this chat when it finishes.",
          retryAfterSeconds: reply.asyncDescriptor.interval,
        }
      : undefined,
    body: clip(publicErrorBody(reply)),
    cacheHit: reply.cacheHit || undefined,
    callId: reply.callId,
    downloads: downloads ?? undefined,
    errorCode: reply.errorCode,
    guidance,
    ok: reply.ok,
    optedOutRows: reply.optedOutRows ?? undefined,
    refusedBy: reply.refusedBy,
    replayed: reply.replayed || undefined,
    resultState: reply.resultState,
    retryAfter: reply.retryAfter,
    routedTool: reply.routedTool,
    routeVariant: reply.routeVariant,
    servedBy: reply.servedBy,
    servedVia: reply.servedVia,
    status: reply.status,
    upstreamFailed: reply.upstreamFailed,
  };
}
