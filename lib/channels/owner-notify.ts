import "server-only";

// Posts a short update to the owner's preferred linked channel (Slack, Telegram or
// iMessage). A failed post never fails the run that produced it.
export async function postToOwnerChannel({
  scope,
  text,
  userId,
}: {
  scope: string;
  text: string;
  userId: string;
}): Promise<void> {
  try {
    const { getPreferredChannelForUser, postChannelUpdate } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(userId);
    if (preferred?.threadId) {
      await postChannelUpdate({ text, threadId: preferred.threadId });
    }
  } catch (error) {
    console.error(`[${scope}] Unable to post the owner update`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
