// Skill loading is optional. Tools are never hard-blocked for a missing skill.
// The agent can still find, load, and read skills whenever it wants.

export type SkillRequirement = { ok: true; reason: "optional" };

export function requireSkillBeforeAction(): SkillRequirement {
  return { ok: true, reason: "optional" };
}
