import "server-only";

import {
  forgeConfig,
  listOrgs,
  providerResources,
  redactSecrets,
} from "@/lib/forge/sdk";

function orgRows(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) {
    return body.filter(
      (row): row is Record<string, unknown> =>
        Boolean(row) && typeof row === "object"
    );
  }
  if (body && typeof body === "object") {
    const record = body as { orgs?: unknown; teams?: unknown };
    const list = record.orgs ?? record.teams;
    if (Array.isArray(list)) {
      return list.filter(
        (row): row is Record<string, unknown> =>
          Boolean(row) && typeof row === "object"
      );
    }
  }
  return [];
}

function orgIdOf(row: Record<string, unknown>): string | null {
  if (typeof row.id === "number" || typeof row.id === "string") {
    return String(row.id);
  }
  if (typeof row.org_id === "number" || typeof row.org_id === "string") {
    return String(row.org_id);
  }
  return null;
}

export async function resolveForgeOrgId(
  userId?: string
): Promise<string | null> {
  const configured = forgeConfig().org;
  if (configured && /^\d+$/.test(configured)) {
    return configured;
  }
  const reply = await listOrgs(userId);
  if (!reply.ok) {
    return configured ?? null;
  }
  const rows = orgRows(reply.body);
  if (configured) {
    const match = rows.find(
      (row) =>
        row.slug === configured ||
        row.name === configured ||
        String(row.id) === configured
    );
    const matchedId = match ? orgIdOf(match) : null;
    if (matchedId) {
      return matchedId;
    }
  }
  const [first] = rows;
  return first ? orgIdOf(first) : null;
}

export async function listForgeResources(input: {
  kind?: string;
  provider?: string;
  userId: string;
}) {
  const orgId = await resolveForgeOrgId(input.userId);
  if (!orgId) {
    return {
      error:
        "The catalog team could not be resolved, so resources were not listed.",
      ok: false,
    };
  }
  const reply = await providerResources({
    kind: input.kind,
    orgId,
    provider: input.provider,
    userId: input.userId,
  });
  return {
    body: redactSecrets(reply.body),
    ok: reply.ok,
    status: reply.status,
  };
}
