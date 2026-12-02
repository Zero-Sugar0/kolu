import "server-only";

import { Daytona } from "@daytona/sdk";
import type { Sandbox } from "@daytona/sdk/v2";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type AgentSandbox, agentSandbox } from "@/lib/db/schema";

// The sandbox is the agent's own computer. Kolu's credentials are never passed
// into it: the only environment variables it gets are the ones the agent sets.

let client: Daytona | undefined;

function getDaytona() {
  if (!process.env.DAYTONA_API_KEY) {
    throw new Error("DAYTONA_API_KEY is not configured");
  }
  client ??= new Daytona({ apiKey: process.env.DAYTONA_API_KEY });
  return client.v2;
}

export async function createOwnedSandbox({
  userId,
  name,
}: {
  userId: string;
  name?: string;
}): Promise<AgentSandbox & { state: string }> {
  const sandbox = await getDaytona().create({ name });
  const [row] = await db
    .insert(agentSandbox)
    .values({ daytonaId: sandbox.id, name: name ?? null, userId })
    .returning();
  return { ...row, state: String(sandbox.state ?? "started") };
}

export function listOwnedSandboxes(userId: string) {
  return db
    .select()
    .from(agentSandbox)
    .where(and(eq(agentSandbox.userId, userId), isNull(agentSandbox.deletedAt)))
    .orderBy(desc(agentSandbox.createdAt))
    .limit(50);
}

// Resolves an owned sandbox row to a live Daytona handle. Anything that isn't
// owned by this user, or was deleted, is treated as not found.
export async function getOwnedSandbox(
  userId: string,
  rowId: string
): Promise<{ row: AgentSandbox; sandbox: Sandbox }> {
  const [row] = await db
    .select()
    .from(agentSandbox)
    .where(
      and(
        eq(agentSandbox.id, rowId),
        eq(agentSandbox.userId, userId),
        isNull(agentSandbox.deletedAt)
      )
    )
    .limit(1);
  if (!row) {
    throw new Error("Sandbox not found");
  }
  const sandbox = await getDaytona().get(row.daytonaId);
  return { row, sandbox };
}

export async function markSandboxDeleted(userId: string, rowId: string) {
  await db
    .update(agentSandbox)
    .set({ deletedAt: new Date() })
    .where(and(eq(agentSandbox.id, rowId), eq(agentSandbox.userId, userId)));
}

export async function deleteOwnedSandbox(userId: string, rowId: string) {
  const { row, sandbox } = await getOwnedSandbox(userId, rowId);
  await getDaytona().delete(sandbox, { timeoutSeconds: 120 });
  await markSandboxDeleted(userId, row.id);
}
