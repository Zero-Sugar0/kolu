"use server";

import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  issueChannelLinkCode,
  revokeChannelConnection,
  setPreferredChannelConnection,
} from "@/lib/channels/connections";
import {
  imessageNumberForLinks,
  telegramBotUsername,
} from "@/lib/channels/deep-links";
import type { ChannelProvider } from "@/lib/channels/providers";
import {
  CHANNEL_PROVIDERS,
  photonConfigured,
  whatsappConfigured,
} from "@/lib/channels/providers";
import { registerTelegramWebhook } from "@/lib/channels/telegram-webhook";
import { clientSafeActionError } from "@/lib/security/client-error";

const idSchema = z.string().uuid();

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

export async function createChannelLinkCode(provider: ChannelProvider) {
  const userId = await requireUserId();
  if (!userId) {
    return { error: "Sign in with a registered account to link a channel." };
  }
  if (!CHANNEL_PROVIDERS.includes(provider)) {
    return { error: "Choose Slack, Telegram, or iMessage." };
  }

  try {
    if (provider === "telegram") {
      const webhook = await registerTelegramWebhook();
      if (!webhook.ok) {
        return { error: webhook.error };
      }
    }
    if (provider === "whatsapp" && !whatsappConfigured()) {
      return {
        error:
          "WhatsApp is not set up on this deployment. Add the WhatsApp Business credentials first.",
      };
    }
    if (provider === "imessage" && !photonConfigured()) {
      return {
        error:
          "iMessage is not set up on this deployment. Add the Photon project ID and API key first.",
      };
    }

    const result = await issueChannelLinkCode(userId, provider);
    return {
      code: result.code,
      expiresAt: result.expiresAt.toISOString(),
      imessageNumber: provider === "imessage" ? imessageNumberForLinks() : null,
      telegramBot: provider === "telegram" ? await telegramBotUsername() : null,
    };
  } catch (error) {
    return clientSafeActionError(
      error,
      "Could not generate a channel code.",
      "channels"
    );
  }
}

export async function revokeChannelConnectionAction(connectionId: string) {
  const userId = await requireUserId();
  const parsedId = idSchema.safeParse(connectionId);
  if (!userId || !parsedId.success) {
    return { error: "This channel connection could not be revoked." };
  }

  const removed = await revokeChannelConnection({
    connectionId: parsedId.data,
    userId,
  });
  return removed ? { ok: true } : { error: "Channel connection not found." };
}

export async function setPreferredChannelAction({
  connectionId,
  preferred,
}: {
  connectionId: string;
  preferred: boolean;
}) {
  const userId = await requireUserId();
  const parsedId = idSchema.safeParse(connectionId);
  if (!userId || !parsedId.success || typeof preferred !== "boolean") {
    return { error: "Could not update the delivery preference." };
  }

  try {
    await setPreferredChannelConnection({
      connectionId: parsedId.data,
      preferred,
      userId,
    });
    return { ok: true };
  } catch {
    return { error: "Channel connection not found." };
  }
}
