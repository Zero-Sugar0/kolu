import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Adapter, Author, StateAdapter } from "chat";
import { parseChannelLinkCommand } from "@/lib/channels/link-code";
import {
  inboundFromSlashCommand,
  shouldHandleChannelInbound,
} from "@/lib/channels/slash-inbound";

const LINK_CODE = "A1B2C3D4E5F6";

const stubState: StateAdapter = {
  acquireLock: async () => null,
  appendToList: async () => undefined,
  connect: async () => undefined,
  delete: async () => undefined,
  dequeue: async () => null,
  disconnect: async () => undefined,
  enqueue: async () => 0,
  extendLock: async () => false,
  forceReleaseLock: async () => undefined,
  get: async () => null,
  getList: async () => [],
  isSubscribed: async () => false,
  queueDepth: async () => 0,
  releaseLock: async () => undefined,
  set: async () => undefined,
  setIfNotExists: async () => true,
  subscribe: async () => undefined,
  unsubscribe: async () => undefined,
};

const user: Author = {
  fullName: "Ada",
  isBot: false,
  isMe: false,
  userId: "42",
  userName: "ada",
};

// tsx compiles these tests as CJS because package.json has no "type": "module".
// The Chat SDK packages export only the "import" condition, so they must be
// loaded with dynamic import rather than a static require.
async function loadChatSdk() {
  const chat = await import("chat");
  const telegram = await import("@chat-adapter/telegram");
  const slack = await import("@chat-adapter/slack");
  return { chat, slack, telegram };
}

function slashEventChannel(
  ChannelImpl: typeof import("chat").ChannelImpl,
  adapter: Adapter,
  id: string
) {
  // Same construction as chat@4.45.0 handleSlashCommandEvent: isDM is omitted.
  return new ChannelImpl({
    adapter,
    id,
    stateAdapter: stubState,
  });
}

describe("slash command inbound channel", () => {
  it("treats a Telegram DM /link CODE as a DM even when event.channel.isDM is false", async () => {
    const { chat, telegram } = await loadChatSdk();
    const adapter = telegram.createTelegramAdapter({
      botToken: "test-token",
      persistThreadHistory: false,
    });
    const bot = new chat.Chat({
      adapters: { telegram: adapter },
      state: stubState,
      userName: "Yed",
    });
    const eventChannel = slashEventChannel(
      chat.ChannelImpl,
      adapter,
      "telegram:12345"
    );
    assert.equal(eventChannel.isDM, false);

    const inbound = inboundFromSlashCommand(
      (channelId) => bot.thread(channelId),
      {
        channel: eventChannel,
        command: "/link",
        text: LINK_CODE,
        user,
      }
    );

    assert.equal(inbound.thread.id, "telegram:12345");
    assert.equal(inbound.channel.isDM, true);
    assert.equal(inbound.incoming.text, `/link ${LINK_CODE}`);
    assert.equal(parseChannelLinkCommand(inbound.incoming.text), LINK_CODE);
    assert.equal(
      shouldHandleChannelInbound({
        existing: false,
        isDM: inbound.channel.isDM,
      }),
      true
    );
  });

  it("treats a Telegram DM /start as a DM even when event.channel.isDM is false", async () => {
    const { chat, telegram } = await loadChatSdk();
    const adapter = telegram.createTelegramAdapter({
      botToken: "test-token",
      persistThreadHistory: false,
    });
    const bot = new chat.Chat({
      adapters: { telegram: adapter },
      state: stubState,
      userName: "Yed",
    });
    const eventChannel = slashEventChannel(
      chat.ChannelImpl,
      adapter,
      "telegram:12345"
    );
    assert.equal(eventChannel.isDM, false);

    const inbound = inboundFromSlashCommand(
      (channelId) => bot.thread(channelId),
      {
        channel: eventChannel,
        command: "/start",
        text: "",
        user,
      }
    );

    assert.equal(inbound.channel.isDM, true);
    assert.equal(inbound.incoming.text, "/start");
    assert.equal(
      shouldHandleChannelInbound({
        existing: false,
        isDM: inbound.channel.isDM,
      }),
      true
    );
  });

  it("keeps a Telegram group slash command from an unlinked user ignored", async () => {
    const { chat, telegram } = await loadChatSdk();
    const adapter = telegram.createTelegramAdapter({
      botToken: "test-token",
      persistThreadHistory: false,
    });
    const bot = new chat.Chat({
      adapters: { telegram: adapter },
      state: stubState,
      userName: "Yed",
    });
    const eventChannel = slashEventChannel(
      chat.ChannelImpl,
      adapter,
      "telegram:-1001234567890"
    );
    assert.equal(eventChannel.isDM, false);

    const inbound = inboundFromSlashCommand(
      (channelId) => bot.thread(channelId),
      {
        channel: eventChannel,
        command: "/link",
        text: LINK_CODE,
        user,
      }
    );

    assert.equal(inbound.channel.isDM, false);
    assert.equal(
      shouldHandleChannelInbound({
        existing: false,
        isDM: inbound.channel.isDM,
      }),
      false
    );
  });

  it("treats a Slack DM slash command as a DM and a Slack channel command as a group", async () => {
    const { chat, slack } = await loadChatSdk();
    const adapter = slack.createSlackAdapter({
      botToken: "xoxb-test",
      signingSecret: "secret",
    });
    const bot = new chat.Chat({
      adapters: { slack: adapter },
      state: stubState,
      userName: "Yed",
    });

    const dmEventChannel = slashEventChannel(
      chat.ChannelImpl,
      adapter,
      "slack:D0ABC"
    );
    assert.equal(dmEventChannel.isDM, false);
    const dmInbound = inboundFromSlashCommand(
      (channelId) => bot.thread(channelId),
      {
        channel: dmEventChannel,
        command: "/link",
        text: LINK_CODE,
        user,
      }
    );
    assert.equal(dmInbound.channel.isDM, true);
    assert.equal(
      shouldHandleChannelInbound({
        existing: false,
        isDM: dmInbound.channel.isDM,
      }),
      true
    );

    const groupEventChannel = slashEventChannel(
      chat.ChannelImpl,
      adapter,
      "slack:C0ABC"
    );
    assert.equal(groupEventChannel.isDM, false);
    const groupInbound = inboundFromSlashCommand(
      (channelId) => bot.thread(channelId),
      {
        channel: groupEventChannel,
        command: "/start",
        text: "",
        user,
      }
    );
    assert.equal(groupInbound.channel.isDM, false);
    assert.equal(
      shouldHandleChannelInbound({
        existing: false,
        isDM: groupInbound.channel.isDM,
      }),
      false
    );
  });
});
