"use server";

import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  issueChannelLinkCode,
  revokeChannelConnection,
  setPreferredChannelConnection,
} from "@/lib/channels/connections";
import { registerTelegramWebhook } from "@/lib/channels/telegram-webhook";

const idSchema = z.string().uuid();

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

export async function createChannelLinkCode(provider: "slack" | "telegram") {
  const userId = await requireUserId();
  if (!userId) {
    return { error: "Sign in with a registered account to link a channel." };
  }
  if (provider !== "slack" && provider !== "telegram") {
    return { error: "Choose Slack or Telegram." };
  }

  try {
    if (provider === "telegram") {
      const webhook = await registerTelegramWebhook();
      if (!webhook.ok) {
        return { error: webhook.error };
      }
    }

    const result = await issueChannelLinkCode(userId, provider);
    return { code: result.code, expiresAt: result.expiresAt.toISOString() };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not generate a channel code.",
    };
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

export async function registerTelegramWebhookAction() {
  const userId = await requireUserId();
  if (!userId) {
    return { error: "Sign in with a registered account first." };
  }
  try {
    const result = await registerTelegramWebhook();
    return result.ok ? { url: result.url } : { error: result.error };
  } catch {
    return {
      error: "Could not connect Telegram right now. Try again shortly.",
    };
  }
}
