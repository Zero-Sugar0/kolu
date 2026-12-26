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
import { meetingHours } from "@/lib/meetings/duration";
import { MEETING_GUIDE } from "@/lib/meetings/meeting-guide";
import {
  isMeetingVoice,
  MEETING_THINK_LIVE_PROVIDER,
  type MeetingModelId,
  type MeetingVoiceId,
  resolveMeetingModel,
} from "@/lib/meetings/options";
import { applyParticipantEvent } from "@/lib/meetings/roster";
import { meetingThinkToken } from "@/lib/meetings/think-auth";
import {
  type ServerFunction,
  withServerEndpoints,
} from "@/lib/meetings/think-function-config";
import { meetingThinkTools } from "@/lib/meetings/think-tools";
import { transcriptTextFromWords } from "@/lib/meetings/transcript";
import { recordMeetingUsage } from "@/lib/usage/usage";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";
import { CLIENT_SESSION_GUIDE } from "@/lib/voice/client-session-guide";
import { thinkProviderConfig } from "@/lib/voice/think-provider";

export type RecallRegion =
  | "us-west-2"
  | "us-east-1"
  | "eu-central-1"
  | "ap-northeast-1";
const RECALL_REGIONS: readonly RecallRegion[] = [
  "us-west-2",
  "us-east-1",
  "eu-central-1",
  "ap-northeast-1",
];
const KOLO_AGENT_PROMPT = [
  "You are Yed, a business teammate joining this meeting as a transparent AI participant. You are not a human attendee and do not impersonate anyone.",
  "Listen carefully to the full discussion. Several people may be speaking. Speak in natural, concise sentences when directly addressed or when you can materially help with a clarification, synthesis, missed consideration, or focused question. Do not answer every turn.",
  "Do not interrupt; wait for a natural pause. Do not speak just to fill silence. Keep each turn to one or two short sentences unless the group asks for detail.",
  "Answer the question asked. Never invent facts, decisions, owners, deadlines, user opinions, or commitments. Respect requests to stop speaking or leave.",
  "Never say the words asterisk or star, and never name any formatting symbol, even when a message you are relaying has one.",
  "Do not keep restating that you are an AI. Say it when you join and when someone asks; after that, just take part in the meeting.",
].join("\n\n");
const DEFAULT_JOIN_MESSAGE =
  "Yed is an AI participant. This call is being recorded for a transcript and follow-up; I can help with context or next steps when useful.";
const DEFAULT_GREETING =
  "Hi, Yed here. I’m an AI meeting assistant, and this call is being recorded for the transcript.";
const KOLO_KEYTERMS = [
  "Yed",
  "Recall.ai",
  "Deepgram",
  "meeting agenda",
  "decision owner",
  "follow-up owner",
  "next steps",
  "risk register",
  "blocker",
  "escalation",
  "customer success",
  "product roadmap",
  "quarterly planning",
  "OKRs",
  "KPIs",
];

function getRecallRegion(): RecallRegion {
  const region = (process.env.RECALL_REGION ?? "us-west-2").toLowerCase();
  if (!RECALL_REGIONS.includes(region as RecallRegion)) {
    throw new Error(
      `Invalid RECALL_REGION '${region}'. Supported values: ${RECALL_REGIONS.join(", ")}.`
    );
  }
  return region as RecallRegion;
}

function getRecallApiKey(): string {
  const key = process.env.RECALL_API_KEY;
  if (!key) {
    throw new Error("RECALL_API_KEY environment variable is missing.");
  }
  return key;
}

function getPublicApiBaseUrl(): string {
  const value = process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!value) {
    throw new Error("PUBLIC_API_BASE_URL is required for Recall callbacks.");
  }
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname === "localhost" ||
    url.hostname.endsWith(".localhost")
  ) {
    throw new Error(
      "PUBLIC_API_BASE_URL must be a publicly reachable HTTPS URL."
    );
  }
  return url.origin;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(response: Response): number | null {
  if (response.status === 429) {
    const retryAfter = Number.parseInt(
      response.headers.get("Retry-After") ?? "",
      10
    );
    return Number.isFinite(retryAfter) ? retryAfter * 1000 : 5000;
  }
  if (response.status === 503) {
    return 10_000;
  }
  if (response.status === 507) {
    return 30_000;
  }
  return null;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  attempt = 1
): Promise<Response> {
  const response = await fetch(url, options);
  const delay = retryDelay(response);
  if (delay === null || attempt >= 6) {
    return response;
  }
  await sleep(delay + Math.ceil(Math.random() * 5) * 1000);
  return fetchWithRetry(url, options, attempt + 1);
}

async function recall<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithRetry(
    `https://${getRecallRegion()}.recall.ai/api/v1${path}`,
    {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: getRecallApiKey(),
        "Content-Type": "application/json",
        ...init.headers,
      },
    }
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Recall.ai ${response.status}: ${detail.slice(0, 500) || response.statusText}`
    );
  }
  return response.json() as Promise<T>;
}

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

// What the bot's thinking step needs: the model, the prompt, and the tools as server functions.
type MeetingTools = {
  functions: ServerFunction[];
  prompt: string;
  think: { model: string; provider: string };
};

// Loads the owner's tools for this meeting and turns them into server functions. The prompt is
// the meeting's own prompt, the meeting guidance, and the agent's business brief.
async function buildMeetingTools(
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

export type CreateMeetingOptions = {
  meetingUrl: string;
  botName?: string;
  aiModel: MeetingModelId;
  voiceModel: MeetingVoiceId;
  meetingContext?: string;
  agentId?: string | null;
  greeting?: string;
};

// English meetings transcribe best with a fixed English hint. "multi" mixed in
// other languages and produced words that were not spoken.
const MEETING_TRANSCRIPT_LANGUAGE = "en";

function buildYedPrompt(meetingContext?: string): string {
  const context = meetingContext?.trim();
  return context
    ? [
        KOLO_AGENT_PROMPT,
        `Private meeting context, only to inform relevant answers; do not recite or disclose it unnecessarily:\n${context}`,
      ].join("\n\n")
    : KOLO_AGENT_PROMPT;
}

function buildCreateBotPayload(
  options: CreateMeetingOptions,
  publicUrl: string,
  tools: MeetingTools
): Record<string, unknown> {
  const recordingConfig: Record<string, unknown> = {
    include_bot_in_recording: { audio: true },
    realtime_endpoints: [
      {
        events: [
          "transcript.data",
          "participant_events.join",
          "participant_events.leave",
          "participant_events.update",
        ],
        type: "webhook",
        url: `${publicUrl}/api/webhooks/recall`,
      },
    ],
    transcript: {
      diarization: { use_separate_streams_when_available: true },
      provider: {
        deepgram_streaming: {
          language: MEETING_TRANSCRIPT_LANGUAGE,
          mip_opt_out: true,
          model: "nova-3",
        },
      },
    },
  };

  return {
    // Leave on our own once everyone else has gone, so the bot does not stay
    // in an empty meeting or keep recording after it ends.
    automatic_leave: {
      everyone_left_timeout: { activate_after: null, timeout: 120 },
      waiting_room_timeout: 1200,
    },
    bot_name:
      options.botName?.trim().slice(0, 100) || "Yed — Business Teammate",
    chat: {
      on_bot_join: {
        message: DEFAULT_JOIN_MESSAGE,
        pin: true,
        send_to: "everyone",
      },
    },
    join_at: new Date().toISOString(),
    meeting_url: options.meetingUrl,
    output_media: {
      audio: {
        config: {
          agent: {
            greeting: options.greeting?.trim() || DEFAULT_GREETING,
            language: "en",
            listen: {
              provider: {
                // Turn-taking for a group: answer after 2.5 seconds of silence at most.
                eager_eot_threshold: 0.5,
                eot_threshold: 0.7,
                eot_timeout_ms: 2500,
                keyterms: KOLO_KEYTERMS,
                model: "flux-general-en",
                type: "deepgram",
                version: "v2",
              },
            },
            speak: {
              provider: {
                expressivity: 1,
                model: options.voiceModel,
                speed: 1.05,
                type: "deepgram",
                version: "v2",
              },
            },
            think: {
              // The same model path as calls: Deepgram runs the model. The tools are server
              // functions that Deepgram calls on our server, each bound to this meeting by
              // its token.
              functions: tools.functions,
              prompt: tools.prompt,
              provider: thinkProviderConfig(tools.think),
            },
            // Think Live manages conversational timing without replacing the
            // selected AI Gateway reasoning model.
            think_live: { provider: MEETING_THINK_LIVE_PROVIDER },
          },
        },
        kind: "deepgram",
      },
    },
    recording_config: recordingConfig,
    variant: {
      google_meet: "web_4_core",
      microsoft_teams: "web_4_core",
      webex: "web_4_core",
      zoom: "web_4_core",
    },
  };
}

// Statuses that mean the bot has not yet started transcribing. Receiving
// transcript words proves the bot is in the call and recording, so the
// meeting moves to live even if a status webhook was missed.
const PRE_LIVE_STATUSES = ["joining", "waiting_room", "in_meeting"];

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
      ...buildCreateBotPayload({ ...options, botName }, publicUrl, tools),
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
          message: "Yed was scheduled to join this meeting.",
          type: "created",
        },
      ],
      agentId: options.agentId ?? null,
      aiModel: options.aiModel,
      botId: bot.id,
      botName,
      id,
      meetingUrl: options.meetingUrl,
      status: "joining",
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
      await recall(`/bot/${encodeURIComponent(item.botId)}/leave_call/`, {
        body: "{}",
        method: "POST",
      });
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
          "Yed left the meeting."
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
  if (["done", "fatal", "call_ended", "left"].includes(item.status)) {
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
