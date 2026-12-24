import { z } from "zod";

// The shape of the agent's questionnaire, shared by the tool and the chat. It is kept apart from the tool so
// the chat can check a call before drawing it: a call the model sent badly must show a note, never a crash.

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

export const questionnaireInputSchema = z
  .object({
    questions: z.array(questionSchema).min(1).max(6),
    title: z.string().max(120).optional(),
  })
  .refine(
    (input) =>
      new Set(input.questions.map((question) => question.name)).size ===
      input.questions.length,
    { message: "Each question needs its own name." }
  );

export type QuestionnaireInput = z.infer<typeof questionnaireInputSchema>;
