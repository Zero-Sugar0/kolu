import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting, type MeetingActivity, type MeetingUtterance } from "@/lib/db/schema";
import { isMeetingModel, isMeetingVoice, type MeetingModelId, type MeetingVoiceId } from "@/lib/meetings/options";
import { KOLO_MEETING_AVATAR_BASE64 } from "@/lib/meetings/meeting-avatar";

export type RecallRegion = "us-west-2" | "us-east-1" | "eu-central-1" | "ap-northeast-1";
const RECALL_REGIONS: readonly RecallRegion[] = ["us-west-2", "us-east-1", "eu-central-1", "ap-northeast-1"];
const KOLO_AGENT_PROMPT = [
  "You are Kolu, a transparent AI meeting participant. You are not a human attendee and do not impersonate anyone.",
  "Listen carefully to the full discussion. Speak in natural, concise sentences when directly addressed or when you can materially help with a clarification, synthesis, missed consideration, or focused question.",
  "Do not interrupt; wait for a natural pause. Do not speak just to fill silence. Keep each turn to one or two short sentences unless the group asks for detail.",
  "Answer the question asked. Never invent facts, decisions, owners, deadlines, user opinions, or commitments. Respect requests to stop speaking or leave.",
].join("\n\n");
const DEFAULT_JOIN_MESSAGE = "Kolu is an AI participant. This call is being recorded for a transcript and follow-up; I can help with context or next steps when useful.";
const DEFAULT_GREETING = "Hi, Kolu here. I’m an AI meeting assistant. This call is being recorded for transcript and follow-up. I’ll listen and speak when I can help.";
const KOLO_KEYTERMS = ["Kolu", "Recall.ai", "Deepgram", "meeting agenda", "decision owner", "follow-up owner", "next steps", "risk register", "blocker", "escalation", "customer success", "product roadmap", "quarterly planning", "OKRs", "KPIs"];

function getRecallRegion(): RecallRegion {
  const region = (process.env.RECALL_REGION ?? "us-west-2").toLowerCase();
  if (!RECALL_REGIONS.includes(region as RecallRegion)) throw new Error(`Invalid RECALL_REGION '${region}'. Supported values: ${RECALL_REGIONS.join(", ")}.`);
  return region as RecallRegion;
}

function getRecallApiKey(): string {
  const key = process.env.RECALL_API_KEY;
  if (!key) throw new Error("RECALL_API_KEY environment variable is missing.");
  return key;
}

function getPublicApiBaseUrl(): string {
  const value = process.env.PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!value) throw new Error("PUBLIC_API_BASE_URL is required for Recall callbacks.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname === "localhost" || url.hostname.endsWith(".localhost")) {
    throw new Error("PUBLIC_API_BASE_URL must be a publicly reachable HTTPS URL.");
  }
  return url.origin;
}

function getGatewayKey(): string {
  const key = process.env.AI_GATEWAY_API_KEY ?? process.env.VERCEL_AI_GATEWAY_API_KEY;
  if (!key) throw new Error("AI_GATEWAY_API_KEY is required for selectable meeting reasoning models.");
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(response: Response): number | null {
  if (response.status === 429) {
    const retryAfter = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);
    return Number.isFinite(retryAfter) ? retryAfter * 1000 : 5000;
  }
  if (response.status === 503) return 10_000;
  if (response.status === 507) return 30_000;
  return null;
}

async function fetchWithRetry(url: string, options: RequestInit, attempt = 1): Promise<Response> {
  const response = await fetch(url, options);
  const delay = retryDelay(response);
  if (delay === null || attempt >= 6) return response;
  await sleep(delay + Math.ceil(Math.random() * 5) * 1000);
  return fetchWithRetry(url, options, attempt + 1);
}

async function recall<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithRetry(`https://${getRecallRegion()}.recall.ai/api/v1${path}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: getRecallApiKey(), Accept: "application/json", "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Recall.ai ${response.status}: ${detail.slice(0, 500) || response.statusText}`);
  }
  return response.json() as Promise<T>;
}

export function validMeetingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)zoom\.us$|(^|\.)meet\.google\.com$|(^|\.)teams\.microsoft\.com$|(^|\.)webex\.com$|(^|\.)gotomeeting\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export type CreateMeetingOptions = {
  meetingUrl: string;
  botName?: string;
  aiModel: MeetingModelId;
  voiceModel: MeetingVoiceId;
  meetingContext?: string;
};

function buildKoluPrompt(meetingContext?: string): string {
  const context = meetingContext?.trim();
  return context ? [KOLO_AGENT_PROMPT, `Private meeting context, only to inform relevant answers; do not recite or disclose it unnecessarily:\n${context}`].join("\n\n") : KOLO_AGENT_PROMPT;
}

function buildCreateBotPayload(options: CreateMeetingOptions, publicUrl: string): Record<string, unknown> {
  const gatewayKey = getGatewayKey();
  const recordingConfig: Record<string, unknown> = {
    include_bot_in_recording: { audio: true },
    transcript: {
      provider: { deepgram_streaming: { model: "nova-3", language: "multi", mip_opt_out: true } },
      diarization: { use_separate_streams_when_available: true },
    },
    realtime_endpoints: [{ url: `${publicUrl}/api/webhooks/recall`, type: "webhook", events: ["transcript.data"] }],
  };

  return {
    meeting_url: options.meetingUrl,
    join_at: new Date().toISOString(),
    bot_name: options.botName?.trim().slice(0, 100) || "Kolu — Business Assistant",
    variant: { zoom: "web_4_core", google_meet: "web_4_core", microsoft_teams: "web_4_core", webex: "web_4_core" },
    recording_config: recordingConfig,
    automatic_video_output: {
      in_call_not_recording: { kind: "jpeg", b64_data: KOLO_MEETING_AVATAR_BASE64 },
      in_call_recording: { kind: "jpeg", b64_data: KOLO_MEETING_AVATAR_BASE64 },
    },
    output_media: {
      audio: {
        kind: "deepgram",
        config: {
          agent: {
            language: "en",
            listen: {
              provider: {
                type: "deepgram",
                version: "v2",
                model: "flux-general-en",
                eager_eot_threshold: 0.5,
                eot_threshold: 0.7,
                eot_timeout_ms: 4000,
                keyterms: KOLO_KEYTERMS,
              },
            },
            think: {
              provider: { type: "open_ai", model: options.aiModel },
              endpoint: {
                url: "https://ai-gateway.vercel.sh/v1/chat/completions",
                headers: { authorization: `Bearer ${gatewayKey}` },
              },
              prompt: buildKoluPrompt(options.meetingContext),
            },
            speak: {
              provider: { type: "deepgram", version: "v2", model: options.voiceModel, speed: 1.05, expressivity: 0 },
            },
            greeting: DEFAULT_GREETING,
          },
        },
      },
    },
    chat: { on_bot_join: { send_to: "everyone", message: DEFAULT_JOIN_MESSAGE, pin: true } },
  };
}

function appendActivity(current: MeetingActivity[], type: string, message: string): MeetingActivity[] {
  return [...current, { id: randomUUID(), type, message, createdAt: new Date().toISOString() }].slice(-100);
}

export async function createMeeting(userId: string, options: CreateMeetingOptions) {
  if (!validMeetingUrl(options.meetingUrl)) throw new Error("Enter a supported HTTPS Zoom, Google Meet, Teams, Webex, or GoTo Meeting link.");
  if (!isMeetingModel(options.aiModel)) throw new Error("Choose a supported meeting AI model.");
  if (!isMeetingVoice(options.voiceModel)) throw new Error("Choose a supported Deepgram voice.");
  const id = randomUUID();
  const botName = options.botName?.trim().slice(0, 100) || "Kolu — Business Assistant";
  const bot = await recall<{ id: string }>("/bot/", {
    method: "POST",
    body: JSON.stringify({
      ...buildCreateBotPayload({ ...options, botName }, getPublicApiBaseUrl()),
      metadata: { kolu_meeting_id: id, kolu_user_id: userId },
    }),
  });
  const [saved] = await db.insert(meeting).values({
    id,
    botId: bot.id,
    botName,
    meetingUrl: options.meetingUrl,
    status: "joining",
    transcript: [],
    activity: [{ id: randomUUID(), type: "created", message: "Kolu was scheduled to join this meeting.", createdAt: new Date().toISOString() }],
    aiModel: options.aiModel,
    voiceModel: options.voiceModel,
    userId,
  }).returning();
  return saved;
}

export function listMeetings(userId: string) {
  return db.select().from(meeting).where(eq(meeting.userId, userId)).orderBy(desc(meeting.createdAt)).limit(50);
}

export async function leaveMeeting(userId: string, id: string) {
  const [item] = await db.select().from(meeting).where(and(eq(meeting.id, id), eq(meeting.userId, userId))).limit(1);
  if (!item) return null;
  if (!["done", "fatal", "call_ended", "left"].includes(item.status)) {
    await recall(`/bot/${encodeURIComponent(item.botId)}/leave_call/`, { method: "POST", body: "{}" });
    const [updated] = await db.update(meeting).set({
      status: "left",
      endedAt: new Date(),
      updatedAt: new Date(),
      activity: appendActivity(item.activity, "left", "Kolu left the meeting."),
    }).where(and(eq(meeting.id, id), eq(meeting.userId, userId))).returning();
    return updated;
  }
  return item;
}

export function verifyRequestFromRecall({ secret, headers, payload }: {
  secret: string;
  headers: Record<string, string>;
  payload: string | Buffer | null;
}): void {
  const messageId = headers["webhook-id"] ?? headers["svix-id"];
  const timestamp = headers["webhook-timestamp"] ?? headers["svix-timestamp"];
  const signatureHeader = headers["webhook-signature"] ?? headers["svix-signature"];
  if (!secret || !secret.startsWith("whsec_")) throw new Error("Recall verification secret is missing or invalid.");
  if (!messageId || !timestamp || !signatureHeader || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) throw new Error("Recall webhook headers are missing or expired.");
  const signingKey = Buffer.from(secret.slice("whsec_".length), "base64");
  const body = Buffer.isBuffer(payload) ? payload.toString("utf8") : payload ?? "";
  const expected = createHmac("sha256", signingKey).update(`${messageId}.${timestamp}.${body}`).digest();
  for (const versionedSignature of signatureHeader.split(" ")) {
    const [version, signature] = versionedSignature.split(",");
    if (version !== "v1" || !signature) continue;
    const received = Buffer.from(signature, "base64");
    if (received.length === expected.length && timingSafeEqual(received, expected)) return;
  }
  throw new Error("No matching Recall signature found.");
}

type RecallEvent = {
  event?: string;
  data?: {
    bot?: { id?: string };
    data?: {
      words?: Array<{ text?: string; start_timestamp?: { relative?: number }; end_timestamp?: { relative?: number } }>;
      participant?: { id?: number | string; name?: string | null };
      sub_code?: string;
    };
  };
};

export async function processRecallEvent(event: RecallEvent, webhookId?: string): Promise<void> {
  const botId = event.data?.bot?.id;
  if (!botId) return;
  const [item] = await db.select().from(meeting).where(eq(meeting.botId, botId)).limit(1);
  if (!item) return;
  const now = new Date();
  if (event.event === "transcript.data") {
    const data = event.data?.data;
    const words = data?.words ?? [];
    const text = words.map((word) => word.text ?? "").join("").trim();
    if (!text) return;
    const id = webhookId ?? `${data?.participant?.id ?? "speaker"}-${words[0]?.start_timestamp?.relative ?? now.getTime()}-${text.slice(0, 24)}`;
    if (item.transcript.some((line) => line.id === id)) return;
    const utterance: MeetingUtterance = {
      id,
      speaker: data?.participant?.name || "Participant",
      participantId: typeof data?.participant?.id === "number" ? data.participant.id : null,
      text,
      startSeconds: words[0]?.start_timestamp?.relative ?? null,
      endSeconds: words.at(-1)?.end_timestamp?.relative ?? null,
      receivedAt: now.toISOString(),
    };
    await db.update(meeting).set({
      transcript: [...item.transcript, utterance],
      updatedAt: now,
    }).where(eq(meeting.id, item.id));
    return;
  }
  const statusMap: Record<string, string> = {
    "bot.joining_call": "joining",
    "bot.in_waiting_room": "waiting_room",
    "bot.in_call_not_recording": "in_meeting",
    "bot.recording_permission_allowed": "in_meeting",
    "bot.recording_permission_denied": "in_meeting",
    "bot.in_call_recording": "live",
    "bot.call_ended": "call_ended",
    "bot.done": "done",
    "bot.fatal": "fatal",
  };
  const status = event.event ? statusMap[event.event] : undefined;
  if (!status) return;
  const terminal = ["done", "fatal", "call_ended"].includes(status);
  const description: Record<string, string> = {
    joining: "Kolu is joining the meeting.",
    waiting_room: "Kolu is waiting to be admitted.",
    in_meeting: "Kolu joined the meeting.",
    live: "Live recording and transcription started.",
    call_ended: "The meeting call ended.",
    done: "Meeting processing completed.",
    fatal: "The meeting bot encountered an error.",
  };
  await db.update(meeting).set({
    status,
    error: ["bot.fatal", "bot.recording_permission_denied"].includes(event.event ?? "") ? event.data?.data?.sub_code ?? "Meeting bot error." : item.error,
    endedAt: terminal ? now : item.endedAt,
    updatedAt: now,
    activity: appendActivity(item.activity, status, description[status] ?? status),
  }).where(eq(meeting.id, item.id));
}
