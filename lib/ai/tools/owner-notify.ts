import { tool } from "ai";
import { z } from "zod";
import { notifyOwnerNow } from "@/lib/owner/notify";

// Lets the agent message the owner on its own: on their linked channel when they have
// one, otherwise in their latest chat. Quiet hours do not apply, by the owner's choice.
export function createOwnerNotifyTools(
  userId: string,
  options?: { dedupeKey?: string }
) {
  return {
    notifyOwner: tool({
      description:
        "Send the owner a short message now, for something they need to know: a problem, a decision they must make, or a result. It goes to their linked channel, or to their latest chat. Use it sparingly; there is a limit per hour.",
      execute: async ({ message }) => {
        const result = await notifyOwnerNow({
          dedupeKey: options?.dedupeKey,
          text: message,
          userId,
        });
        if (result.limited) {
          return {
            error:
              "The hourly limit for messages to the owner has been reached. Try again later.",
          };
        }
        if (result.duplicate) {
          return { delivered: "already_sent" };
        }
        return { delivered: result.delivered };
      },
      inputSchema: z.object({ message: z.string().min(3).max(1000) }),
    }),
  };
}
