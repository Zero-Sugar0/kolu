import "server-only";

import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import {
  CHANNEL_LINK_ATTEMPT_WINDOW_MS,
  CHANNEL_LINK_CODE_COOLDOWN_MS,
  CHANNEL_LINK_CODE_TTL_MS,
  generateChannelLinkCode,
  hashChannelLinkCode,
  isChannelLinkCodeUsable,
  isChannelLinkRateLimited,
} from "@/lib/channels/link-code";
import type { ChannelProvider } from "@/lib/channels/providers";
import { db } from "@/lib/db/queries";
import {
  channelConnection,
  channelLinkAttempt,
  channelLinkCode,
  chat,
  user,
} from "@/lib/db/schema";

export type { ChannelProvider } from "@/lib/channels/providers";

export function listChannelConnectionsForUser(userId: string) {
  return db
    .select({
      createdAt: channelConnection.createdAt,
      id: channelConnection.id,
      preferredForUpdates: channelConnection.preferredForUpdates,
      provider: channelConnection.provider,
      updatedAt: channelConnection.updatedAt,
    })
    .from(channelConnection)
    .where(eq(channelConnection.userId, userId))
    .orderBy(desc(channelConnection.createdAt));
}

export async function issueChannelLinkCode(
  userId: string,
  provider: ChannelProvider
) {
  const now = new Date();
  const code = generateChannelLinkCode();
  const expiresAt = new Date(now.getTime() + CHANNEL_LINK_CODE_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1)
      .for("update");

    const [recent] = await tx
      .select({ id: channelLinkCode.id })
      .from(channelLinkCode)
      .where(
        and(
          eq(channelLinkCode.userId, userId),
          eq(channelLinkCode.provider, provider),
          gt(
            channelLinkCode.createdAt,
            new Date(now.getTime() - CHANNEL_LINK_CODE_COOLDOWN_MS)
          )
        )
      )
      .limit(1);

    if (recent) {
      throw new Error(
        "Wait 30 seconds before generating another linking code."
      );
    }

    // Only the codes for this channel are replaced. Codes for the other channel
    // stay valid until they expire.
    await tx
      .update(channelLinkCode)
      .set({ consumedAt: now })
      .where(
        and(
          eq(channelLinkCode.userId, userId),
          eq(channelLinkCode.provider, provider),
          isNull(channelLinkCode.consumedAt)
        )
      );
    await tx.insert(channelLinkCode).values({
      codeHash: hashChannelLinkCode(code),
      expiresAt,
      provider,
      userId,
    });
  });
  return { code, expiresAt };
}

export async function findChannelConnection({
  externalTenantId,
  externalUserId,
  provider,
}: {
  externalTenantId: string;
  externalUserId: string;
  provider: ChannelProvider;
}) {
  const [connection] = await db
    .select()
    .from(channelConnection)
    .where(
      and(
        eq(channelConnection.externalTenantId, externalTenantId),
        eq(channelConnection.externalUserId, externalUserId),
        eq(channelConnection.provider, provider)
      )
    )
    .limit(1);
  return connection ?? null;
}

export function consumeChannelLinkCode({
  code,
  externalTenantId,
  externalUserId,
  provider,
  threadId,
}: {
  code: string;
  externalTenantId: string;
  externalUserId: string;
  provider: ChannelProvider;
  threadId: string;
}) {
  const now = new Date();
  const codeHash = hashChannelLinkCode(code);
  return db.transaction(async (tx) => {
    const windowCutoff = new Date(
      now.getTime() - CHANNEL_LINK_ATTEMPT_WINDOW_MS
    );
    const [attempt] = await tx
      .insert(channelLinkAttempt)
      .values({
        attempts: 1,
        externalTenantId,
        externalUserId,
        provider,
        windowStartedAt: now,
      })
      .onConflictDoUpdate({
        set: {
          attempts: sql`CASE WHEN ${channelLinkAttempt.windowStartedAt} <= ${windowCutoff.toISOString()}::timestamptz THEN 1 ELSE ${channelLinkAttempt.attempts} + 1 END`,
          updatedAt: now,
          windowStartedAt: sql`CASE WHEN ${channelLinkAttempt.windowStartedAt} <= ${windowCutoff.toISOString()}::timestamptz THEN ${now.toISOString()}::timestamptz ELSE ${channelLinkAttempt.windowStartedAt} END`,
        },
        target: [
          channelLinkAttempt.provider,
          channelLinkAttempt.externalTenantId,
          channelLinkAttempt.externalUserId,
        ],
      })
      .returning({ attempts: channelLinkAttempt.attempts });

    if (isChannelLinkRateLimited(attempt.attempts)) {
      return { status: "rate_limited" as const };
    }

    const [link] = await tx
      .select({
        consumedAt: channelLinkCode.consumedAt,
        expiresAt: channelLinkCode.expiresAt,
        id: channelLinkCode.id,
        userId: channelLinkCode.userId,
      })
      .from(channelLinkCode)
      .where(
        and(
          eq(channelLinkCode.codeHash, codeHash),
          // A code works only in the channel it was issued for.
          or(
            eq(channelLinkCode.provider, provider),
            isNull(channelLinkCode.provider)
          ),
          gt(channelLinkCode.expiresAt, now),
          isNull(channelLinkCode.consumedAt)
        )
      )
      .limit(1)
      .for("update");

    if (
      !link ||
      !isChannelLinkCodeUsable({
        consumedAt: link.consumedAt,
        expiresAt: link.expiresAt,
        now,
      })
    ) {
      return { status: "invalid" as const };
    }

    const [existing] = await tx
      .select({ id: channelConnection.id })
      .from(channelConnection)
      .where(
        and(
          eq(channelConnection.externalTenantId, externalTenantId),
          eq(channelConnection.externalUserId, externalUserId),
          eq(channelConnection.provider, provider)
        )
      )
      .limit(1);

    if (existing) {
      return { status: "already_linked" as const };
    }

    const [account] = await tx
      .select({ id: user.id, lastChatId: user.lastChatId })
      .from(user)
      .where(eq(user.id, link.userId))
      .limit(1);
    if (!account) {
      return { status: "invalid" as const };
    }

    let chatId: string | null = null;
    if (account.lastChatId) {
      const [ownedChat] = await tx
        .select({ id: chat.id })
        .from(chat)
        .where(
          and(eq(chat.id, account.lastChatId), eq(chat.userId, account.id))
        )
        .limit(1);
      chatId = ownedChat?.id ?? null;
    }

    if (!chatId) {
      chatId = crypto.randomUUID();
      await tx.insert(chat).values({
        createdAt: now,
        id: chatId,
        title: "Kolu updates",
        userId: account.id,
        visibility: "private",
      });
      await tx
        .update(user)
        .set({ lastChatId: chatId, updatedAt: new Date() })
        .where(eq(user.id, account.id));
    }

    const [created] = await tx
      .insert(channelConnection)
      .values({
        chatId,
        externalTenantId,
        externalUserId,
        preferredForUpdates: false,
        provider,
        threadId,
        userId: account.id,
      })
      .onConflictDoNothing()
      .returning({ id: channelConnection.id });

    if (!created) {
      return { status: "already_linked" as const };
    }

    await tx
      .update(channelLinkCode)
      .set({ consumedAt: now })
      .where(eq(channelLinkCode.id, link.id));
    await tx
      .delete(channelLinkAttempt)
      .where(
        and(
          eq(channelLinkAttempt.externalTenantId, externalTenantId),
          eq(channelLinkAttempt.externalUserId, externalUserId),
          eq(channelLinkAttempt.provider, provider)
        )
      );

    return {
      chatId,
      connectionId: created.id,
      status: "linked" as const,
      userId: account.id,
    };
  });
}

export async function updateChannelThread({
  chatId,
  connectionId,
  threadId,
}: {
  chatId: string;
  connectionId: string;
  threadId: string;
}) {
  await db
    .update(channelConnection)
    .set({ chatId, threadId, updatedAt: new Date() })
    .where(eq(channelConnection.id, connectionId));
}

export async function revokeChannelConnection({
  connectionId,
  userId,
}: {
  connectionId: string;
  userId: string;
}) {
  const [removed] = await db
    .delete(channelConnection)
    .where(
      and(
        eq(channelConnection.id, connectionId),
        eq(channelConnection.userId, userId)
      )
    )
    .returning({ id: channelConnection.id });
  return Boolean(removed);
}

export async function setPreferredChannelConnection({
  connectionId,
  preferred,
  userId,
}: {
  connectionId: string;
  preferred: boolean;
  userId: string;
}) {
  await db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: channelConnection.id })
      .from(channelConnection)
      .where(
        and(
          eq(channelConnection.id, connectionId),
          eq(channelConnection.userId, userId)
        )
      )
      .limit(1);
    if (!owned) {
      throw new Error("Channel connection not found.");
    }

    await tx
      .update(channelConnection)
      .set({ preferredForUpdates: false, updatedAt: new Date() })
      .where(eq(channelConnection.userId, userId));
    if (preferred) {
      await tx
        .update(channelConnection)
        .set({ preferredForUpdates: true, updatedAt: new Date() })
        .where(
          and(
            eq(channelConnection.id, connectionId),
            eq(channelConnection.userId, userId)
          )
        );
    }
  });
}
