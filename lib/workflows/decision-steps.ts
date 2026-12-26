import { routedSkillPrompt } from "@/lib/decisions/skill-router";
import { rememberSkill } from "@/lib/skills/loaded-store";

export async function routeSkillStep(input: {
  chatId?: string | null;
  task: string;
  userId: string;
}): Promise<string | null> {
  "use step";

  const prompt = await routedSkillPrompt(input.task, {
    chatId: input.chatId,
    userId: input.userId,
  });
  const match = prompt?.match(/## Pre-loaded skill: ([a-z0-9-]+)/);
  if (match?.[1] && input.chatId) {
    await rememberSkill(input.userId, input.chatId, match[1]);
  }
  return prompt;
}
