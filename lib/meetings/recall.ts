import { meetingNeedsFollowup } from "@/lib/followups/rules";
import { queueFollowupQuietly } from "@/lib/followups/service";
import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type MeetingActivity,
  type MeetingParticipant,
  type MeetingUtterance,
  meeting,
} from "@/lib/db/schema";
import { agentBrief } from "@/lib/meetings/agent-brief";
import { getMeetingAgent } from "@/lib/meetings/agents";
import {
  buildCreateBotPayload,
  type CreateMeetingOptions,
  type MeetingTools,
  videoWebsocketUrl,
} from "@/lib/meetings/bot-config";
import { meetingHours } from "@/lib/meetings/duration";
import { resolveJoinAt } from "@/lib/meetings/join-at";
import { persistMeetingMedia } from "@/lib/meetings/media";
import { MEETING_GUIDE } from "@/lib/meetings/meeting-guide";
import { isMeetingVoice, resolveMeetingModel } from "@/lib/meetings/options";
import { getPublicApiBaseUrl, recall } from "@/lib/meetings/recall-http";
import { applyParticipantEvent } from "@/lib/meetings/roster";
import { storeScreenshareFrame } from "@/lib/meetings/screenshare-store";
import { meetingThinkToken } from "@/lib/meetings/think-auth";
import { withServerEndpoints } from "@/lib/meetings/think-function-config";
import { meetingThinkTools } from "@/lib/meetings/think-tools";
import { transcriptTextFromWords } from "@/lib/meetings/transcript";
import { recordMeetingUsage } from "@/lib/usage/usage";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";
import { CLIENT_SESSION_GUIDE } from "@/lib/voice/client-session-guide";

export type { CreateMeetingOptions } from "@/lib/meetings/bot-config";
export type { RecallRegion } from "@/lib/meetings/recall-http";

const KOLO_AGENT_PROMPT = [
  "You are Yed, a business teammate joining this meeting as a transparent AI participant. You are not a human attendee and do not impersonate anyone.",
  "Listen carefully to the full discussion. Several people may be speaking. Speak in natural, concise sentences when directly addressed or when you can materially help with a clarification, synthesis, missed consideration, or focused question. Do not answer every turn.",
  "Do not interrupt; wait for a natural pause. Do not speak just to fill silence. Keep each turn to one or two short sentences unless the group asks for detail.",
  "Answer the question asked. Never invent facts, decisions, owners, deadlines, user opinions, or commitments. Respect requests to stop speaking or leave.",
  "Never say the words asterisk or star, and never name any formatting symbol, even when a message you are relaying has one.",
  "Do not keep restating that you are an AI. Say it when you join and when someone asks; after that, just take part in the meeting.",
].join("\n\n");

export { recall } from "@/lib/meetings/recall-http";

export function validMeetingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      /(^|\.)zoom\.us$|(^|\.)meet\.google\.com$|(^|\.)teams\.microsoft\.com$|(^|\.)webex\.com$|(^|\.)gotomeeting\.com$/i.test(
        url.hostname
      )
    );
  } catch {
    return false;
  }
}

// Loads the owner's tools for this meeting and turns them into server functions. The prompt is
// the meeting's own prompt, the meeting guidance, and the agent's business brief.
export async function buildMeetingTools(
  userId: string,
  meetingId: string,
  options: CreateMeetingOptions,
  agent: Awaited<ReturnType<typeof getMeetingAgent>>,
  publicUrl: string
): Promise<MeetingTools> {
  const appSlugs = (agent?.apps ?? []).map((app) => app.slug);
  const definitions = callToolDefinitions(
    await meetingThinkTools(userId, meetingId, appSlugs)
  );
  const think = resolveMeetingModel(options.aiModel);
  return {
    functions: withServerEndpoints(definitions, {
      meetingId,
      publicUrl,
      token: meetingThinkToken(meetingId),
    }),
    prompt: [
      buildYedPrompt(options.meetingContext),
      CLIENT_SESSION_GUIDE,
      MEETING_GUIDE,
      agentBrief(agent ?? null),
    ].join("\n\n"),
    think,
  };
}

function buildYedPrompt(meetingContext?: string): string {
  const context = meetingContext?.trim();
  return context
    ? [
        KOLO_AGENT_PROMPT,
        `Private meeting context, only to inform relevant answers; do not recite or disclose it unnecessarily:\n${context}`,
      ].join("\n\n")
    : KOLO_AGENT_PROMPT;
}

export function meetingBotPayload(
  options: CreateMeetingOptions,
  publicUrl: string,
  tools: MeetingTools,
  extras?: { joinAt?: string }
): Record<string, unknown> {
  return buildCreateBotPayload(options, publicUrl, tools, {
    joinAt: extras?.joinAt,
    videoWebsocketUrl:
      process.env.RECALL_VIDEO_WEBSOCKET_URL?.trim() ||
      videoWebsocketUrl(publicUrl),
  });
}

// Statuses that mean the bot has not yet started transcribing. Receiving
// transcript words proves the bot is in the call and recording, so the
// meeting moves to live even if a status webhook was missed.
const PRE_LIVE_STATUSES = [
  "joining",
  "scheduled",
  "waiting_room",
  "in_meeting",
];

function appendActivity(
  current: MeetingActivity[],
  type: string,
  message: string,
  id: string = randomUUID()
): MeetingActivity[] {
  return [
    ...current,
    { createdAt: new Date().toISOString(), id, message, type },
  ].slice(-100);
}

export async function createMeeting(
  userId: string,
  options: CreateMeetingOptions
) {
  if (!validMeetingUrl(options.meetingUrl)) {
    throw new Error(
      "Enter a supported HTTPS Zoom, Google Meet, Teams, Webex, or GoTo Meeting link."
    );
  }
  // A model saved before the list changed falls back to the current default, not an error.
  if (!isMeetingVoice(options.voiceModel)) {
    throw new Error("Choose a supported Deepgram voice.");
  }
  const join = resolveJoinAt(options.joinAt);
  const id = randomUUID();
  const botName =
    options.botName?.trim().slice(0, 100) || "Yed — Business Teammate";
  const publicUrl = getPublicApiBaseUrl();
  const agent = options.agentId
    ? await getMeetingAgent(userId, options.agentId)
    : undefined;
  const tools = await buildMeetingTools(userId, id, options, agent, publicUrl);
  const bot = await recall<{ id: string }>("/bot/", {
    body: JSON.stringify({
      ...meetingBotPayload(
        { ...options, botName, joinAt: join.iso },
        publicUrl,
        tools
      ),
      metadata: { yed_meeting_id: id, yed_user_id: userId },
    }),
    method: "POST",
  });
  const [saved] = await db
    .insert(meeting)
    .values({
      activity: [
        {
          createdAt: new Date().toISOString(),
          id: randomUUID(),
          message: join.scheduled
            ? `Yed is scheduled to join this meeting at ${join.iso}.`
            : "Yed was scheduled to join this meeting.",
          type: "created",
        },
      ],
      agentId: options.agentId ?? null,
      aiModel: options.aiModel,
      botId: bot.id,
      botName,
      id,
      inspectScreen: Boolean(options.inspectScreen),
      joinAt: new Date(join.iso),
      meetingUrl: options.meetingUrl,
      status: join.scheduled ? "scheduled" : "joining",
      transcript: [],
      userId,
      voiceModel: options.voiceModel,
    })
    .returning();
  return saved;
}

export function listMeetings(userId: string) {
  return db
    .select()
    .from(meeting)
    .where(eq(meeting.userId, userId))
    .orderBy(desc(meeting.createdAt))
    .limit(50);
}

async function claimMeetingEnd(id: string, endedAt: Date): Promise<boolean> {
  const updated = await db
    .update(meeting)
    .set({ endedAt })
    .where(and(eq(meeting.id, id), isNull(meeting.endedAt)))
    .returning({ id: meeting.id });
  return updated.length > 0;
}

const RECALL_ENDED_CODES = [
  "analysis_done",
  "call_ended",
  "done",
  "fatal",
  "recording_done",
];

// The latest status code Recall has for a bot, or null if it cannot be read.
async function recallBotStatus(botId: string): Promise<string | null> {
  try {
    const bot = await recall<{
      status_changes?: { code?: string }[];
    }>(`/bot/${encodeURIComponent(botId)}/`);
    const changes = bot.status_changes ?? [];
    return changes.at(-1)?.code ?? null;
  } catch {
    return null;
  }
}

export async function leaveMeeting(userId: string, id: string) {
  const [item] = await db
    .select()
    .from(meeting)
    .where(and(eq(meeting.id, id), eq(meeting.userId, userId)))
    .limit(1);
  if (!item) {
    return null;
  }
  if (!["done", "fatal", "call_ended", "left"].includes(item.status)) {
    try {
      if (item.status === "scheduled") {
        await recall(`/bot/${encodeURIComponent(item.botId)}/`, {
          method: "DELETE",
        });
      } else {
        await recall(`/bot/${encodeURIComponent(item.botId)}/leave_call/`, {
          body: "{}",
          method: "POST",
        });
      }
    } catch (error) {
      // Recall refuses the command when the bot is not in the call. If its own
      // status says it has already ended, record that. Otherwise report the real
      // status so the problem can be seen.
      const current = await recallBotStatus(item.botId);
      if (!current || !RECALL_ENDED_CODES.includes(current)) {
        throw new Error(
          `Yed could not leave: Recall reports the bot as "${current ?? "unknown"}".`,
          { cause: error }
        );
      }
    }
    const leftAt = new Date();
    if (await claimMeetingEnd(item.id, leftAt)) {
      await recordMeetingUsage({
        hours: meetingHours({ activity: item.activity, endedAt: leftAt }),
        userId,
      });
    }
    const [updated] = await db
      .update(meeting)
      .set({
        activity: appendActivity(
          item.activity,
          "left",
          item.status === "scheduled"
            ? "The scheduled join was cancelled."
            : "Yed left the meeting."
        ),
        endedAt: leftAt,
        status: "left",
        updatedAt: new Date(),
      })
      .where(and(eq(meeting.id, id), eq(meeting.userId, userId)))
      .returning();
    return updated;
  }
  return item;
}

export function verifyRequestFromRecall({
  secret,
  headers,
  payload,
}: {
  secret: string;
  headers: Record<string, string>;
  payload: string | Buffer | null;
}): void {
  const messageId = headers["webhook-id"] ?? headers["svix-id"];
  const timestamp = headers["webhook-timestamp"] ?? headers["svix-timestamp"];
  const signatureHeader =
    headers["webhook-signature"] ?? headers["svix-signature"];
  if (!secret?.startsWith("whsec_")) {
    throw new Error("Recall verification secret is missing or invalid.");
  }
  if (
    !messageId ||
    !timestamp ||
    !signatureHeader ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  ) {
    throw new Error("Recall webhook headers are missing or expired.");
  }
  const signingKey = Buffer.from(secret.slice("whsec_".length), "base64");
  const body = Buffer.isBuffer(payload)
    ? payload.toString("utf8")
    : (payload ?? "");
  const expected = createHmac("sha256", signingKey)
    .update(`${messageId}.${timestamp}.${body}`)
    .digest();
  for (const versionedSignature of signatureHeader.split(" ")) {
    const [version, signature] = versionedSignature.split(",");
    if (version !== "v1" || !signature) {
      continue;
    }
    const received = Buffer.from(signature, "base64");
    if (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    ) {
      return;
    }
  }
  throw new Error("No matching Recall signature found.");
}

type RecallEvent = {
  event?: string;
  data?: {
    bot?: { id?: string };
    data?: {
      words?: Array<{
        text?: string;
        start_timestamp?: { relative?: number };
        end_timestamp?: { relative?: number };
      }>;
      participant?: { id?: number | string; name?: string | null };
      sub_code?: string;
    };
  };
};

export async function processRecallEvent(
  event: RecallEvent,
  webhookId?: string
): Promise<void> {
  if (event.event === "video_separate_png.data") {
    await storeScreenshareFrame(event);
    return;
  }
  const botId = event.data?.bot?.id;
  if (!botId) {
    return;
  }
  const [item] = await db
    .select()
    .from(meeting)
    .where(eq(meeting.botId, botId))
    .limit(1);
  if (!item) {
    return;
  }
  const now = new Date();
  if (event.event?.startsWith("participant_events.")) {
    const participant = event.data?.data?.participant;
    const roster = applyParticipantEvent(
      item.participants,
      {
        id: participant?.id,
        name: participant?.name,
        type: event.event,
      },
      item.botName
    );
    if (roster !== item.participants) {
      await db
        .update(meeting)
        .set({ participants: roster as MeetingParticipant[] })
        .where(eq(meeting.id, item.id));
    }
    return;
  }
  if (event.event === "transcript.data") {
    const data = event.data?.data;
    const words = data?.words ?? [];
    const text = transcriptTextFromWords(words);
    if (!text) {
      return;
    }
    const id =
      webhookId ??
      `${data?.participant?.id ?? "speaker"}-${words[0]?.start_timestamp?.relative ?? now.getTime()}-${text.slice(0, 24)}`;
    if (item.transcript.some((line) => line.id === id)) {
      return;
    }
    const utterance: MeetingUtterance = {
      endSeconds: words.at(-1)?.end_timestamp?.relative ?? null,
      id,
      participantId:
        typeof data?.participant?.id === "number" ? data.participant.id : null,
      receivedAt: now.toISOString(),
      speaker: data?.participant?.name || "Participant",
      startSeconds: words[0]?.start_timestamp?.relative ?? null,
      text,
    };
    const isPreLive = PRE_LIVE_STATUSES.includes(item.status);
    await db
      .update(meeting)
      .set({
        activity: isPreLive
          ? appendActivity(
              item.activity,
              "live",
              "Live transcription started. Yed is in the meeting."
            )
          : item.activity,
        status: isPreLive ? "live" : item.status,
        transcript: [...item.transcript, utterance],
        updatedAt: now,
      })
      .where(eq(meeting.id, item.id));
    return;
  }
  const statusMap: Record<string, string> = {
    "bot.call_ended": "call_ended",
    "bot.done": "done",
    "bot.fatal": "fatal",
    "bot.in_call_not_recording": "in_meeting",
    "bot.in_call_recording": "live",
    "bot.in_waiting_room": "waiting_room",
    "bot.joining_call": "joining",
    "bot.recording_permission_allowed": "in_meeting",
    "bot.recording_permission_denied": "in_meeting",
  };
  const status = event.event ? statusMap[event.event] : undefined;
  if (!status) {
    return;
  }
  // A worker can be retried after the meeting update committed but before the
  // inbox row was marked processed. Use the provider event ID as the activity
  // ID so that retry is safe for lifecycle events as well as transcripts.
  if (
    webhookId &&
    item.activity.some((activity) => activity.id === webhookId)
  ) {
    return;
  }
  const terminal = ["done", "fatal", "call_ended"].includes(status);
  if (terminal && (await claimMeetingEnd(item.id, now))) {
    await recordMeetingUsage({
      hours: meetingHours({ activity: item.activity, endedAt: now }),
      userId: item.userId,
    });
  }
  const description: Record<string, string> = {
    call_ended: "The meeting call ended.",
    done: "Meeting processing completed.",
    fatal: "The meeting bot encountered an error.",
    in_meeting: "Yed joined the meeting.",
    joining: "Yed is joining the meeting.",
    live: "Live recording and transcription started.",
    waiting_room: "Yed is waiting to be admitted.",
  };
  await db
    .update(meeting)
    .set({
      activity: appendActivity(
        item.activity,
        status,
        description[status] ?? status,
        webhookId
      ),
      endedAt: terminal ? now : item.endedAt,
      error: ["bot.fatal", "bot.recording_permission_denied"].includes(
        event.event ?? ""
      )
        ? (event.data?.data?.sub_code ?? "Meeting bot error.")
        : item.error,
      status,
      updatedAt: now,
    })
    .where(eq(meeting.id, item.id));

  if (status === "done") {
    await persistMeetingMedia(item.id, item.botId);
  }

  // Once Recall has finished processing and something was said, queue the follow-up.
  // It runs a few minutes later, after the transcript has settled.
  if (
    meetingNeedsFollowup({
      status,
      transcriptLines: Array.isArray(item.transcript)
        ? item.transcript.length
        : 0,
    })
  ) {
    await queueFollowupQuietly(item.userId, { id: item.id, kind: "meeting" });
  }
}

export async function sendMeetingMessage(
  userId: string,
  id: string,
  messageText: string
) {
  const [item] = await db
    .select()
    .from(meeting)
    .where(and(eq(meeting.id, id), eq(meeting.userId, userId)))
    .limit(1);
  if (!item) {
    throw new Error("Meeting not found.");
  }
  if (
    ["done", "fatal", "call_ended", "left", "scheduled"].includes(item.status)
  ) {
    throw new Error("Meeting has ended.");
  }
  await recall(`/bot/${encodeURIComponent(item.botId)}/send_chat_message/`, {
    body: JSON.stringify({
      message: messageText.slice(0, 2000),
      to: "everyone",
    }),
    method: "POST",
  });
  return { meetingId: id, sent: true };
}
