import "server-only";

import { put } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting } from "@/lib/db/schema";
import {
  decodeScreensharePng,
  parseVideoSeparatePngEvent,
  screenshareBlobPath,
  shouldStoreScreenshareFrame,
} from "@/lib/meetings/screenshare";

export async function storeScreenshareFrame(payload: unknown): Promise<void> {
  const parsed = parseVideoSeparatePngEvent(payload);
  if (!parsed) {
    return;
  }
  const decoded = decodeScreensharePng(parsed);
  if (!decoded) {
    return;
  }
  const botId =
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    payload.data &&
    typeof payload.data === "object" &&
    "bot" in payload.data &&
    payload.data.bot &&
    typeof payload.data.bot === "object" &&
    "id" in payload.data.bot &&
    typeof payload.data.bot.id === "string"
      ? payload.data.bot.id
      : null;
  if (!botId) {
    return;
  }
  const [item] = await db
    .select()
    .from(meeting)
    .where(eq(meeting.botId, botId))
    .limit(1);
  if (!item?.inspectScreen) {
    return;
  }
  if (
    !shouldStoreScreenshareFrame({
      lastCapturedAt: item.screenshareFrame?.capturedAt,
    })
  ) {
    return;
  }
  const capturedAt = new Date().toISOString();
  let blobPath: string | null = null;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    blobPath = screenshareBlobPath(item.userId, item.id);
    await put(blobPath, decoded.bytes, {
      access: "private",
      allowOverwrite: true,
      contentType: "image/png",
    });
  }
  await db
    .update(meeting)
    .set({
      screenshareFrame: {
        blobPath,
        capturedAt,
        participantId: decoded.participantId,
        participantName: decoded.participantName,
        relativeSeconds: decoded.relativeSeconds,
      },
      updatedAt: new Date(),
    })
    .where(eq(meeting.id, item.id));
}
