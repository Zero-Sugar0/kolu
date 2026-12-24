import { tool } from "ai";
import { questionnaireInputSchema } from "@/lib/ai/questionnaire-schema";

// The agent pauses and asks the owner a short series of questions. This tool has no server step: the
// chat shows the questions, and the owner's answers come back as the tool's result, so the run can
// continue with them. Up to six questions, each with choices and, if wanted, the owner's own text.

export const askQuestionnaireTool = tool({
  description:
    "Pause and ask the owner a short series of questions (up to six) when you need a decision before you can continue. Each question has choices, and can allow the owner to type their own answer. Use it for a real choice, not for things you can find out yourself. The answers come back to you as the result, and you continue from them.",
  inputSchema: questionnaireInputSchema,
});
