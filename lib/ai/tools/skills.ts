import { tool } from "ai";
import { z } from "zod";
import {
  allSkills,
  findSkill,
  readSkillResource,
  skillBody,
} from "@/lib/skills/catalog";
import { searchSkills } from "@/lib/skills/search";

// The agent loads a skill's full steps when the task matches it, and a reference file only when a step
// needs it. A skill's name and description are already in the prompt; nothing else is loaded up front.

export const loadSkillTool = tool({
  description:
    "Load the full steps of a skill, by the name find_skill or list_skills gave, before you start a task it covers. Follow its steps in order.",
  execute: ({ name }) => {
    const skill = findSkill(name);
    if (!skill) {
      return {
        error: `No skill named ${name}. Use a name from the skill list.`,
      };
    }
    const body = skillBody(skill.name);
    if (!body) {
      return {
        error: `The skill ${name} could not be loaded. Continue with the tool's own description.`,
      };
    }
    return {
      body,
      resources: skill.resources,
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

// Lists every skill the agent can load. Use it when the owner asks what the agent can do.
export const listSkillsTool = tool({
  description:
    "List every skill you can load, with its name, what it is for, and the tools it uses. Call this when the owner asks what you can do or which skills you have.",
  execute: () => ({
    skills: allSkills().map((skill) => ({
      description: skill.description,
      name: skill.name,
      tools: skill.tools,
    })),
  }),
  inputSchema: z.object({}),
});

// Finds the skills for a tool or a task. Use it before calling a tool, so the steps for it are known.
export const findSkillTool = tool({
  description:
    "Find the skills that match a tool name or a task, such as gmail, sandbox, or make an invoice. Call this before you use a tool you have not used in this conversation, then load_skill the best match.",
  execute: ({ query }) => {
    const matches = searchSkills(allSkills(), query).map((skill) => ({
      description: skill.description,
      name: skill.name,
      tools: skill.tools,
    }));
    return matches.length > 0
      ? { matches }
      : {
          matches: [],
          note: "No skill matches. Use the tool's own description, and ask the owner first if the step sends a message or changes data.",
        };
  },
  inputSchema: z.object({ query: z.string().min(1).max(200) }),
});
