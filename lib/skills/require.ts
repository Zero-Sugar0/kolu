import { batchWriteNames } from "@/lib/composio/verify-write";
import { routeSkill } from "@/lib/decisions/skill-router";
import { allSkills, findSkill } from "@/lib/skills/catalog";
import { skillVisibleInContext } from "@/lib/skills/context";
import { loadedSkills, loadedSkillTimes } from "@/lib/skills/loaded-store";
import { searchSkills } from "@/lib/skills/search";

export const SKILL_EXEMPT_TOOLS = new Set([
  "askQuestionnaire",
  "askSpecialist",
  "calculate",
  "dateMath",
  "findTools",
  "find_skill",
  "getTime",
  "list_skills",
  "load_skill",
  "missionDone",
  "missionNote",
  "missionPlan",
  "missionWaitFor",
  "readMissionReference",
  "read_skill_resource",
]);

export type SkillRequirement =
  | { ok: true; reason: "exempt" | "loaded" | "none" }
  | {
      load: string;
      matches: string[];
      note: string;
      ok: false;
    };

function queriesFor(toolName: string, payload: unknown): string[] {
  if (toolName !== "COMPOSIO_MULTI_EXECUTE_TOOL") {
    return [toolName];
  }
  const inner = batchWriteNames(payload);
  return inner.length > 0 ? inner : [toolName];
}

async function skillForQuery(
  query: string,
  userId: string
): Promise<string | null> {
  const matches = searchSkills(allSkills(), query).filter(
    (skill) => !skill.always
  );
  if (matches.length === 0) {
    return null;
  }
  const routed = await routeSkill(query, { userId });
  if (routed && findSkill(routed.skillName)) {
    return routed.skillName;
  }
  return matches[0]?.name ?? null;
}

async function chatWindow(chatId: string): Promise<{
  startedAt: number;
  text: string;
} | null> {
  try {
    const { getMessagesByChatId } = await import("@/lib/db/queries");
    const { trimHistory } = await import("@/lib/ai/history");
    const rows = await getMessagesByChatId({ id: chatId });
    const kept = trimHistory(
      rows.map((row) => ({
        id: row.id,
        parts: Array.isArray(row.parts) ? row.parts : [],
        role: row.role,
      })) as Parameters<typeof trimHistory>[0]
    );
    const [first] = kept;
    const started = rows.find((row) => row.id === first?.id)?.createdAt;
    return {
      startedAt: started ? new Date(started).getTime() : 0,
      text: JSON.stringify(kept),
    };
  } catch {
    return null;
  }
}

export async function requireSkillBeforeAction(input: {
  chatId?: string | null;
  contextText?: string;
  instructions?: string;
  payload?: unknown;
  scope: string;
  toolName: string;
  userId: string;
}): Promise<SkillRequirement> {
  if (SKILL_EXEMPT_TOOLS.has(input.toolName)) {
    return { ok: true, reason: "exempt" };
  }

  const queries = queriesFor(input.toolName, input.payload);
  const resolved = await Promise.all(
    queries.map((query) => skillForQuery(query, input.userId))
  );
  const needed = [
    ...new Set(resolved.filter((name): name is string => Boolean(name))),
  ];
  if (needed.length === 0) {
    return { ok: true, reason: "none" };
  }

  const loaded = await loadedSkills(input.userId, input.scope);
  const times = await loadedSkillTimes(input.userId, input.scope);
  const { chatId, contextText: givenContext, instructions } = input;
  let contextText = givenContext;
  let windowStart = 0;
  if (chatId) {
    const window = await chatWindow(chatId);
    if (window) {
      windowStart = window.startedAt;
      contextText = [instructions ?? "", contextText ?? "", window.text]
        .filter(Boolean)
        .join("\n");
    }
  }
  if (contextText !== undefined && instructions) {
    contextText = `${instructions}\n${contextText}`;
  }

  const missing = needed.filter((skill) => {
    if (contextText !== undefined) {
      if (skillVisibleInContext(skill, contextText)) {
        return false;
      }
      // A load from this turn may not be in the saved chat yet. A load from
      // before the kept window has left the model's context.
      const loadedAt = times.get(skill) ?? 0;
      return !(loaded.has(skill) && windowStart > 0 && loadedAt >= windowStart);
    }
    return !loaded.has(skill);
  });

  if (missing.length === 0) {
    return { ok: true, reason: "loaded" };
  }

  const load = missing[0] ?? needed[0];
  return {
    load,
    matches: needed,
    note: `Load the skill ${load} with load_skill before calling ${input.toolName}. A skill counts only while its content is still in this task's context. If no skill matches, find_skill returns nothing and you may use professional judgment.`,
    ok: false,
  };
}
