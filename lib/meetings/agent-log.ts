// Pulls a voice-agent failure out of a Recall webhook. The greeting is spoken
// before the first model turn, so a later Deepgram error does not stop the
// greeting. Recall delivers those failures as bot logs and fatal status events.
// Pure, so the payload shapes can be tested without a webhook.

export type MeetingAgentLog = {
  botId: string | null;
  event: string;
  level: string;
  message: string;
};

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function botIdFrom(data: Record<string, unknown> | null): string | null {
  const bot = record(data?.bot);
  return text(bot?.id, 80) ?? text(data?.bot_id, 80) ?? text(data?.botId, 80);
}

export function meetingAgentLog(event: unknown): MeetingAgentLog | null {
  const body = record(event);
  const name = text(body?.event, 80);
  if (!name) {
    return null;
  }
  const data = record(body?.data);
  const nested = record(data?.data);
  const log = record(data?.log);
  const botId = botIdFrom(data);

  if (name === "bot.log" || name === "bot.output_log") {
    return {
      botId,
      event: name,
      level: text(log?.level, 40) ?? "info",
      message: text(log?.message, 500) ?? "Voice agent log had no message.",
    };
  }
  if (name === "bot.fatal" || name === "realtime_endpoint.failed") {
    return {
      botId,
      event: name,
      level: "error",
      message: text(nested?.sub_code, 200) ?? name,
    };
  }
  return null;
}
