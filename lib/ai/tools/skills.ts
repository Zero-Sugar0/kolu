import { tool } from "ai";
import { z } from "zod";
import { findSkill, readSkillResource } from "@/lib/skills/catalog";

// The agent loads a skill's full steps when the task matches it, and a reference file only when a step
// needs it. A skill's name and description are already in the prompt; nothing else is loaded up front.

export const loadSkillTool = tool({
  description:
    "Load the full steps of a skill from the skill list in your instructions, before you start a task it covers. Follow its steps in order.",
  execute: ({ name }) => {
    const skill = findSkill(name);
    if (!skill) {
      return {
        error: `No skill named ${name}. Use a name from the skill list.`,
      };
    }
    return {
      body: skill.body,
      resources: Object.keys(skill.resources),
      skill: skill.name,
    };
  },
  inputSchema: z.object({ name: z.string().min(1).max(64) }),
});

export const readSkillResourceTool = tool({
  description:
    "Read one reference, example or asset file from a loaded skill, when one of its steps points to it.",
  execute: ({ path, skill }) => readSkillResource(skill, path),
  inputSchema: z.object({
    path: z
      .string()
      .min(1)
      .max(200)
      .describe(
        "A path such as references/contact-rules.md, as listed by load_skill."
      ),
    skill: z.string().min(1).max(64),
  }),
});
