import "server-only";

import { randomUUID } from "node:crypto";
import { postToOwnerChannel } from "@/lib/channels/owner-notify";
import { saveMessages } from "@/lib/db/queries";
import { getMission, recordMissionEvent } from "@/lib/missions/store";

// Every notice is stored on the mission timeline. It is also written into the
// chat that started the mission, and posted to the owner's linked Telegram or
// Slack when there is one. A failed post never fails the mission.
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

  const mission = await getMission(missionId);
  if (mission?.chatId) {
    try {
      await saveMessages({
        messages: [
          {
            attachments: [],
            chatId: mission.chatId,
            createdAt: new Date(),
            id: randomUUID(),
            // The text stays for search, history and the channels. The structured part lets
            // the chat show one live card for the mission instead of a bubble per update.
            parts: [
              { text: `**${mission.title}**\n\n${text}`, type: "text" },
              { missionId, summary: text, type: "mission-update" },
            ],
            role: "assistant",
          },
        ],
      });
    } catch (error) {
      console.error("[missions] Unable to write the notice into the chat", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }

  await postToOwnerChannel({ scope: "missions", text, userId });
}
