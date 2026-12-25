import { questionnaireHasAnswers } from "@/lib/ai/questionnaire-normalize";

type PartLike = {
  output?: unknown;
  state?: string;
  type: string;
};

// Continue the turn only after the owner actually answered. An error output
// from a failed questionnaire call must not start another automatic reply.
export function shouldContinueAfterQuestionnaire(part: PartLike): boolean {
  return (
    part.type === "tool-askQuestionnaire" &&
    part.state === "output-available" &&
    questionnaireHasAnswers(part.output)
  );
}
