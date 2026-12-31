import { FatalError, getStepMetadata } from "workflow";
import {
  checkChatCredits,
  reserveCredits,
  stepCreditsFor,
} from "@/lib/billing/credits";

// Run before each model step of a durable turn. The gate applies to guests (model list
// only) and to owners (plan, model, credits). The step's credits are reserved here,
// atomically, so concurrent turns cannot spend the same credits. A step that finds no
// access stops the turn with a fatal error, so it is not retried.
// A model step that fails after its reservation keeps those credits: the durable turn
// has no per-step failure hook to release them. The overcharge is one step at most.
export async function creditCheckStep({
  modelId,
  userId,
  userType,
}: {
  modelId: string;
  userId: string;
  userType: "guest" | "regular";
}) {
  "use step";
  const gate = await checkChatCredits({ modelId, userId, userType });
  if (!gate.ok) {
    throw new FatalError(`Chat stopped: ${gate.code}`);
  }
  if (userType === "guest") {
    return;
  }
  const { stepId } = getStepMetadata();
  const reservation = await reserveCredits({
    credits: stepCreditsFor(modelId),
    reservationKey: stepId,
    userId,
  });
  if (!reservation.ok) {
    throw new FatalError(`Chat stopped: ${reservation.code}`);
  }
}
