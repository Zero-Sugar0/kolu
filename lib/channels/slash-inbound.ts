import type { Author, Channel, Thread } from "chat";
import { slashCommandText } from "@/lib/channels/link-code";

// Chat SDK 4.45 builds slash-command event.channel with
// `new ChannelImpl({ id, adapter, stateAdapter })` and omits isDM, so
// ChannelImpl defaults isDM to false even in a private chat. createThread()
// sets isDM from adapter.isDM(threadId). Inbound handling must use
// thread.channel, the same object plain DMs and group mentions already pass.
export function inboundFromSlashCommand(
  threadForChannel: (channelId: string) => Thread,
  event: {
    channel: Pick<Channel, "id">;
    command: string;
    text: string;
    user: Author;
  }
): {
  channel: Channel;
  incoming: { author: Author; text: string };
  thread: Thread;
} {
  const thread = threadForChannel(event.channel.id);
  return {
    channel: thread.channel,
    incoming: {
      author: event.user,
      text: slashCommandText(event.command, event.text),
    },
    thread,
  };
}

// Unlinked people are answered only in a private chat. A group never fills
// with pairing instructions, even when a slash command arrives there.
export function shouldHandleChannelInbound({
  existing,
  isDM,
}: {
  existing: boolean;
  isDM: boolean;
}): boolean {
  return isDM || existing;
}
