import "server-only";

import {
  getPreferredChannelForUser,
  postChannelUpdate,
} from "@/lib/channels/bot";

// Posts a short note to the owner's preferred channel. A failure is logged and
// never fails the call that caused it.
export async function notifyOwner(userId: string, text: string) {
  const channel = await getPreferredChannelForUser(userId);
  if (!channel) {
    return;
  }
  try {
    await postChannelUpdate({ text, threadId: channel.threadId });
  } catch (error) {
    console.error(
      "[voice] owner notification failed",
      error instanceof Error ? error.name : "UnknownError"
    );
  }
}
