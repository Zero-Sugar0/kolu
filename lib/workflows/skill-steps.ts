import { skillInstructions } from "@/lib/skills/catalog";

// Skill bodies are read from disk. That Node I/O belongs in a step, not in the
// workflow function that Vercel Workflow compiles without Node modules.
export async function skillInstructionsStep(): Promise<string> {
  "use step";
  await Promise.resolve();
  return skillInstructions();
}
