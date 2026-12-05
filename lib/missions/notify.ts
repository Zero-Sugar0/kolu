import "server-only";

import { recordMissionEvent } from "@/lib/missions/store";

// Every notice is stored on the mission timeline. If the owner has a linked
// Telegram or Slack, it is also posted there. A failed post never fails the mission.
export async function notifyOwner({
  missionId,
  text,
  userId,
}: {
  missionId: string;
  text: string;
  userId: string;
}) {
  await recordMissionEvent({ kind: "notify", missionId, summary: text });
  try {
    const { getPreferredChannelForUser, postChannelUpdate } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(userId);
    if (preferred?.threadId) {
      await postChannelUpdate({ text, threadId: preferred.threadId });
    }
  } catch (error) {
    console.error("[missions] Unable to post the owner notice", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
