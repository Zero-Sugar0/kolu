import "server-only";

// Posts a short note to the owner's preferred channel. A failure is logged and
// never fails the call that caused it.
export async function notifyOwner(userId: string, text: string) {
  try {
    const { getPreferredChannelForUser, postChannelUpdate } = await import(
      "@/lib/channels/bot"
    );
    const channel = await getPreferredChannelForUser(userId);
    if (!channel) {
      return;
    }
    await postChannelUpdate({ text, threadId: channel.threadId });
  } catch (error) {
    console.error(
      "[voice] owner notification failed",
      error instanceof Error ? error.name : "UnknownError"
    );
  }
}
