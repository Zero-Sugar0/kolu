import { tool } from "ai";
import { questionnaireInputSchema } from "@/lib/ai/questionnaire-schema";

// The agent pauses and asks the owner a short series of questions. This tool has no server step: the
// chat shows the questions, and the owner's answers come back as the tool's result, so the run can
// continue with them. Up to six questions, each with choices and, if wanted, the owner's own text.

export const askQuestionnaireTool = tool({
  description:
    "Ask the owner a short questionnaire in the chat. Call this tool; do not write the questions as JSON, a code block, or a showPage. Use it when the owner asks for a questionnaire, or when you need a decision before you can continue. Up to six questions. Each question needs a name, a title, and at least two choices with label and value. Set allowCustom when the owner may type their own answer. The answers come back as the result.",
  inputSchema: questionnaireInputSchema,
});
