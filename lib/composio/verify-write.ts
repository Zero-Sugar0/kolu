import { actionKind } from "@/lib/composio/action-kind";

// High-value writes must be re-read before the agent reports them done.

const HIGH_VALUE =
  /(gmail|outlook|email|hubspot|salesforce|pipedrive|calendar|googlecalendar|sheet|notion|airtable|invoice|quickbooks|xero|stripe)/i;

export function isHighValueWrite(toolName: string): boolean {
  const kind = actionKind(toolName);
  if (kind !== "send" && kind !== "create" && kind !== "update") {
    return false;
  }
  return HIGH_VALUE.test(toolName) || kind === "send";
}

export function verificationHint(toolName: string): string | null {
  if (!isHighValueWrite(toolName)) {
    return null;
  }
  return `This ${toolName} write is not done until you re-read the record (GET, LIST, FIND or FETCH) and the tool result shows the change. Do not report it as complete from the write result alone.`;
}

export function attachWriteVerification(
  toolName: string,
  result: unknown
): unknown {
  const hint = verificationHint(toolName);
  if (!hint) {
    return result;
  }
  if (result && typeof result === "object" && !Array.isArray(result)) {
    return {
      ...(result as Record<string, unknown>),
      verificationRequired: true,
      verifyNext: hint,
    };
  }
  return {
    result,
    verificationRequired: true,
    verifyNext: hint,
  };
}

export function batchWriteNames(input: unknown): string[] {
  if (!input || typeof input !== "object") {
    return [];
  }
  const record = input as Record<string, unknown>;
  const tools = record.tools ?? record.tool_calls ?? record.calls;
  if (!Array.isArray(tools)) {
    const slug = record.tool_slug ?? record.toolSlug ?? record.name;
    return typeof slug === "string" ? [slug] : [];
  }
  const names: string[] = [];
  for (const item of tools) {
    if (typeof item === "string") {
      names.push(item);
      continue;
    }
    if (item && typeof item === "object") {
      const slug =
        (item as { tool_slug?: unknown; toolSlug?: unknown; name?: unknown })
          .tool_slug ??
        (item as { toolSlug?: unknown }).toolSlug ??
        (item as { name?: unknown }).name;
      if (typeof slug === "string") {
        names.push(slug);
      }
    }
  }
  return names;
}
