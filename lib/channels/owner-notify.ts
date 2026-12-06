import "server-only";

// Posts a short update to the owner's preferred linked channel (Slack, Telegram,
// iMessage or WhatsApp). Returns whether the update reached the channel. A failed
// post never fails the run that produced it.
export async function postToOwnerChannel({
  scope,
  text,
  userId,
}: {
  scope: string;
  text: string;
  userId: string;
}): Promise<boolean> {
  try {
    const { getPreferredChannelForUser, postChannelUpdate } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(userId);
    if (!preferred?.threadId) {
      return false;
    }
    await postChannelUpdate({ text, threadId: preferred.threadId });
    return true;
  } catch (error) {
    console.error(`[${scope}] Unable to post the owner update`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}
