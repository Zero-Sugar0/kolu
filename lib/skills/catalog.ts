// Runtime access to the skills. The prompt lists each skill's name and description, and the agent loads a
// skill's body or one of its reference files only when it needs it. Always-on skills are in every prompt.
// Bodies stay on disk; a failed load never throws.

import { type GeneratedSkill, SKILLS } from "@/lib/skills/generated";
import { loadSkillBody, loadSkillResource } from "@/lib/skills/load";

export const alwaysOnSkillText = (): string => {
  try {
    return SKILLS.filter((skill) => skill.always)
      .map((skill) => {
        const body = loadSkillBody(skill.name);
        return body ? `## Always-on skill: ${skill.name}\n\n${body}` : "";
      })
      .filter((part) => part.length > 0)
      .join("\n\n");
  } catch {
    return "";
  }
};

// What a skill is, and how to use one. Skills are not listed here: there will be many, so the agent
// searches for the one it needs with find_skill, instead of carrying every skill in every prompt.
export const SKILL_INSTRUCTIONS = `## Skills

Skills are short, tested, step-by-step guides for specific tasks and tools. Always-on rules are above and always apply. Every other skill is loaded on demand, so you will not see a list of them.

To use a skill:
1. When a task may have a skill, call find_skill with the tool name or the task. Call list_skills when the owner asks what you can do. A skill already loaded in this task does not need to be loaded again. Loading a skill is optional.
2. If a skill matches, call load_skill with its name, and follow its steps in order.
3. Call read_skill_resource for a reference file only when a step points to it.

If find_skill returns nothing, use professional judgment and the tool's own description. Follow the shared autonomy tiers. Loading a skill is optional: tools still run when no skill has been loaded.`;

export function skillInstructions(): string {
  try {
    return [alwaysOnSkillText(), SKILL_INSTRUCTIONS]
      .filter((part) => part.length > 0)
      .join("\n\n");
  } catch {
    return SKILL_INSTRUCTIONS;
  }
}

export function allSkills() {
  return SKILLS;
}

export function findSkill(name: string): GeneratedSkill | null {
  return SKILLS.find((skill) => skill.name === name) ?? null;
}

export function skillBody(name: string): string | null {
  if (!findSkill(name)) {
    return null;
  }
  return loadSkillBody(name);
}

// A resource path must stay inside the skill's own folders. Anything else is refused.
const SAFE_PATH =
  /^(references|examples|assets|scripts)\/[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/i;

export function readSkillResource(
  name: string,
  path: string
): { content: string } | { error: string } {
  const skill = findSkill(name);
  if (!skill) {
    return { error: `No skill named ${name}.` };
  }
  if (!SAFE_PATH.test(path) || path.includes("..")) {
    return { error: "That path is not a skill resource." };
  }
  if (!skill.resources.includes(path)) {
    return { error: `${name} has no resource ${path}.` };
  }
  const content = loadSkillResource(name, path);
  return content === null
    ? { error: `${name} has no resource ${path}.` }
    : { content };
}
