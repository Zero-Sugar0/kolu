import "server-only";

// In-process cache plus Postgres so a skill loaded on one request is still
// known on the next tool call, including voice and durable steps.

const memory = new Map<string, Set<string>>();
const memoryTimes = new Map<string, Map<string, number>>();

function key(userId: string, scope: string): string {
  return `${userId}:${scope}`;
}

export function rememberSkillLocal(
  userId: string,
  scope: string,
  skillName: string,
  loadedAt = Date.now()
): void {
  const id = key(userId, scope);
  const set = memory.get(id) ?? new Set<string>();
  set.add(skillName);
  memory.set(id, set);
  const times = memoryTimes.get(id) ?? new Map<string, number>();
  times.set(skillName, loadedAt);
  memoryTimes.set(id, times);
}

export function loadedSkillsLocal(userId: string, scope: string): Set<string> {
  return new Set(memory.get(key(userId, scope)) ?? []);
}

export function resetLoadedSkillsForTests(): void {
  memory.clear();
  memoryTimes.clear();
}

export async function rememberSkill(
  userId: string,
  scope: string,
  skillName: string
): Promise<void> {
  rememberSkillLocal(userId, scope, skillName);
  try {
    const { db } = await import("@/lib/db/queries");
    const { skillLoad } = await import("@/lib/db/schema");
    await db
      .insert(skillLoad)
      .values({ scope, skillName, userId })
      .onConflictDoUpdate({
        set: { createdAt: new Date() },
        target: [skillLoad.userId, skillLoad.scope, skillLoad.skillName],
      });
  } catch {
    // A missing table or a transient write must not block the load itself.
  }
}

export async function loadedSkills(
  userId: string,
  scope: string
): Promise<Set<string>> {
  const loaded = loadedSkillsLocal(userId, scope);
  const times = await loadedSkillTimes(userId, scope);
  for (const skillName of times.keys()) {
    loaded.add(skillName);
  }
  return loaded;
}

export async function loadedSkillTimes(
  userId: string,
  scope: string
): Promise<Map<string, number>> {
  const times = new Map(memoryTimes.get(key(userId, scope)) ?? []);
  try {
    const { db } = await import("@/lib/db/queries");
    const { skillLoad } = await import("@/lib/db/schema");
    const { and, eq } = await import("drizzle-orm");
    const rows = await db
      .select({
        createdAt: skillLoad.createdAt,
        skillName: skillLoad.skillName,
      })
      .from(skillLoad)
      .where(and(eq(skillLoad.userId, userId), eq(skillLoad.scope, scope)));
    for (const row of rows) {
      const loadedAt = row.createdAt.getTime();
      times.set(row.skillName, loadedAt);
      rememberSkillLocal(userId, scope, row.skillName, loadedAt);
    }
  } catch {
    // Fall back to the in-process set.
  }
  return times;
}
