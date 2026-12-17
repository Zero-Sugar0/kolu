import { tool } from "ai";
import { z } from "zod";

// The agent pauses and asks the owner a short series of questions. This tool has no server step: the
// chat shows the questions, and the owner's answers come back as the tool's result, so the run can
// continue with them. Up to six questions, each with choices and, if wanted, the owner's own text.

const choiceSchema = z.object({
  description: z.string().max(200).optional(),
  label: z.string().min(1).max(120),
  value: z.string().min(1).max(60),
});

const questionSchema = z.object({
  allowCustom: z
    .boolean()
    .optional()
    .describe("Let the owner type their own answer."),
  choices: z.array(choiceSchema).min(2).max(8),
  customLabel: z.string().max(120).optional(),
  customPlaceholder: z.string().max(160).optional(),
  description: z.string().max(240).optional(),
  multiple: z.boolean().optional().describe("Allow more than one choice."),
  name: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  required: z.boolean().optional(),
  title: z.string().min(1).max(200),
});

export const askQuestionnaireTool = tool({
  description:
    "Pause and ask the owner a short series of questions (up to six) when you need a decision before you can continue. Each question has choices, and can allow the owner to type their own answer. Use it for a real choice, not for things you can find out yourself. The answers come back to you as the result, and you continue from them.",
  inputSchema: z
    .object({
      questions: z.array(questionSchema).min(1).max(6),
      title: z.string().max(120).optional(),
    })
    .refine(
      (input) =>
        new Set(input.questions.map((question) => question.name)).size ===
        input.questions.length,
      {
        message: "Each question needs its own name.",
      }
    ),
});
