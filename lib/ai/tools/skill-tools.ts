import { calculateTool } from "@/lib/ai/tools/calculate";
import { loadSkillTool, readSkillResourceTool } from "@/lib/ai/tools/skills";

// The tools every agent that acts for the owner gets: exact arithmetic, and the skills it can load.
export const skillTools = {
  calculate: calculateTool,
  load_skill: loadSkillTool,
  read_skill_resource: readSkillResourceTool,
};
