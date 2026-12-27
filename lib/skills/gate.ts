import type { ToolSet } from "ai";
import { rememberSkill } from "@/lib/skills/loaded-store";

export type SkillGateContext = {
  chatId?: string | null;
  instructions?: string;
  scope: string;
  userId: string;
};

// Skill tools stay available, and a successful load_skill is remembered for
// the task scope. No tool is refused because a skill has not been loaded.
export function withSkillGate(
  tools: ToolSet,
  context: SkillGateContext
): ToolSet {
  const gated: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    if (name !== "load_skill" || !original.execute) {
      gated[name] = definition;
      continue;
    }
    gated[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        const result = await original.execute?.(input, options);
        const skillName =
          result &&
          typeof result === "object" &&
          "skill" in result &&
          typeof (result as { skill: unknown }).skill === "string"
            ? (result as { skill: string }).skill
            : null;
        if (skillName) {
          await rememberSkill(context.userId, context.scope, skillName);
        }
        return result;
      },
    } as ToolSet[string];
  }
  return gated;
}
