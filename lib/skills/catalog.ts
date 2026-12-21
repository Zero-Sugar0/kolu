// Runtime access to the skills. The prompt lists each skill's name and description, and the agent loads a
// skill's body or one of its reference files only when it needs it. Always-on skills are in every prompt.

import { type GeneratedSkill, SKILLS } from "@/lib/skills/generated";

export const skillCatalogLines = (): string[] =>
  SKILLS.filter((skill) => !skill.always).map(
    (skill) => `- ${skill.name}: ${skill.description}`
  );

export const alwaysOnSkillText = (): string =>
  SKILLS.filter((skill) => skill.always)
    .map((skill) => `## Always-on skill: ${skill.name}\n\n${skill.body}`)
    .join("\n\n");

// Everything an agent needs to use skills: the always-on rules, and the list of skills it can load.
export function skillInstructions(): string {
  const list = skillCatalogLines();
  const always = alwaysOnSkillText();
  const catalog =
    list.length > 0
      ? `Skills you can load with load_skill before a task they cover. Load one, follow its steps in order, and read its reference files only when a step points to them:\n${list.join("\n")}`
      : "";
  return [always, catalog].filter((part) => part.length > 0).join("\n\n");
}

export function findSkill(name: string): GeneratedSkill | null {
  return SKILLS.find((skill) => skill.name === name) ?? null;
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
  const content = skill.resources[path];
  return content === undefined
    ? { error: `${name} has no resource ${path}.` }
    : { content };
}
