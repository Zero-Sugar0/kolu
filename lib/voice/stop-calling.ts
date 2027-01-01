// Detect a request to stop being called or contacted. Pure, so tests can
// check the phrases without placing a call.

export type StopCallingIntent = "confirm" | "none" | "stop";

export const STOP_CALLING_STATES = [
  "asked",
  "confirmed",
  "declined",
  "none",
] as const;
export type StopCallingState = (typeof STOP_CALLING_STATES)[number];

export const STOP_CALLING_CONFIRM_QUESTION =
  "Just to check, would you like us to stop calling you?";

export const STOP_CALLING_RULE = `If the caller may be asking you to stop calling them, ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat "stop calling me names" as a request to stop calling. A clear permanent request such as "stop calling me" can be recorded after it is confirmed.`;

export const STOP_CALLING_PENDING_NOTE = `The caller may have asked to stop being called. Ask exactly: "${STOP_CALLING_CONFIRM_QUESTION}" Do not treat the request as confirmed until they say yes.`;

const OPT_OUT_CUES = [
  "stop",
  "quit",
  "don't",
  "dont",
  "do not",
  "never",
  "no more",
  "remove",
  "erase",
  "delete",
  "unsubscribe",
  "opt out",
  "opt-out",
  "cease",
  "didn't",
  "did not",
  "stopped",
  "stopping",
  "can't",
  "cannot",
  "cant",
  "mustn't",
  "mustnt",
  "must not",
  "rather",
  "prefer",
  "not",
] as const;

// Whole-utterance forms that may mark without Jev. Nothing else may be present.
export const STOP_CALLING_ALLOWLIST = [
  "stop calling me",
  "don't call me again",
  "never call me again",
  "take me off your list",
  "put me on your do not call list",
  "remove me from your list",
] as const;

const CONFIRM_CUES =
  /\b(?:unsubscribe|opt(?: me)? out|opt-out|take me off|remove me|remove my name|delete my number|erase(?: my)? number|delete me from your (?:database|list)|erase me from your (?:database|list)|lose my number|cease|harass(?:ing)?|bother(?:ing)?|do not call list|do-not-call|don't want to be called|do not want to be called|no more calls)\b/i;

const CONTACT_WORDS = [
  "call",
  "calling",
  "calls",
  "phone",
  "phoning",
  "ring",
  "ringing",
  "contact",
  "contacting",
  "text",
  "texting",
  "reach",
  "reaching",
  "number",
] as const;

const QUOTED = /"[^"]*"/;
const YES =
  /^(?:yes(?: i do)?|yes please|yeah(?: stop)?|yep|please do|that's right|that is right|correct|sure|absolutely)$/i;
const NO = /^(?:no|nope|no thanks|no thank you|keep calling(?: me)?)$/i;

export function normalizeSpeech(text: string): string {
  return text
    .replaceAll(/[’‘]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .replaceAll(/\s+/g, " ")
    .trim();
}

export function assistantAskedStopCalling(text: string): boolean {
  return normalizeSpeech(text)
    .toLowerCase()
    .includes(STOP_CALLING_CONFIRM_QUESTION.toLowerCase());
}

export function normalizeAllowlistText(text: string): string {
  return normalizeSpeech(text)
    .toLowerCase()
    .replaceAll("'", "")
    .replaceAll(/[^a-z0-9\s]/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}

function whollyQuoted(text: string): boolean {
  return /^"[^"]*"$/.test(normalizeSpeech(text).replace(/[.!?]+$/g, ""));
}

export function isAllowlistedStop(text: string): boolean {
  // A wholly quoted utterance is never an allowlist stop.
  if (whollyQuoted(text)) {
    return false;
  }
  const value = normalizeAllowlistText(text);
  return STOP_CALLING_ALLOWLIST.some(
    (phrase) => normalizeAllowlistText(phrase) === value
  );
}

function clauses(text: string): string[] {
  const quotes: string[] = [];
  const masked = normalizeSpeech(text).replaceAll(/"[^"]*"/g, (span) => {
    quotes.push(span);
    return ` QUOTE${quotes.length - 1} `;
  });
  return masked
    .split(/(?<=[.!?])\s+|;\s+|,\s*but\s+|\s+but\s+|\s+and\s+/i)
    .map((part) =>
      part
        .replace(/[.!?]+$/g, "")
        .replaceAll(
          /QUOTE(\d+)/g,
          (_match, index: string) => quotes[Number(index)] ?? ""
        )
        .trim()
    )
    .filter(Boolean);
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9'\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function cueNearContact(text: string): boolean {
  const tokens = words(text);
  const cueAt: number[] = [];
  const contactAt: number[] = [];
  for (const [index, token] of tokens.entries()) {
    const pair = `${token} ${tokens[index + 1] ?? ""}`.trim();
    if (
      OPT_OUT_CUES.includes(token as (typeof OPT_OUT_CUES)[number]) ||
      OPT_OUT_CUES.includes(pair as (typeof OPT_OUT_CUES)[number]) ||
      (token === "opt" && tokens.slice(index, index + 4).includes("out"))
    ) {
      cueAt.push(index);
    }
    if (CONTACT_WORDS.includes(token as (typeof CONTACT_WORDS)[number])) {
      contactAt.push(index);
    }
  }
  return cueAt.some((cue) =>
    contactAt.some((contact) => Math.abs(cue - contact) <= 6)
  );
}

function classifyClause(text: string): StopCallingIntent {
  if (QUOTED.test(text)) {
    return CONFIRM_CUES.test(text) || cueNearContact(text) ? "confirm" : "none";
  }
  if (CONFIRM_CUES.test(text) || cueNearContact(text)) {
    // A cue is never none. Only an exact allowlisted utterance is a regex stop.
    return "confirm";
  }
  return "none";
}

export function stopCallingIntent(text: string): StopCallingIntent {
  if (whollyQuoted(text)) {
    const inner = normalizeSpeech(text)
      .replace(/[.!?]+$/g, "")
      .slice(1, -1);
    return stopCallingIntent(inner) === "none" ? "none" : "confirm";
  }
  if (isAllowlistedStop(text)) {
    return "stop";
  }
  const parts = clauses(text);
  if (parts.length === 0) {
    return "none";
  }
  let intent: StopCallingIntent = "none";
  for (const part of parts) {
    const next = classifyClause(part);
    if (next === "confirm") {
      intent = "confirm";
    }
  }
  return intent;
}

export function isStopCallingRequest(text: string): boolean {
  return stopCallingIntent(text) === "stop";
}

export function isStopCallingYes(text: string): boolean {
  return YES.test(normalizeSpeech(text).replace(/[.!?]+$/g, ""));
}

export function isStopCallingNo(text: string): boolean {
  return NO.test(normalizeSpeech(text).replace(/[.!?]+$/g, ""));
}

export function userTurns(
  turns: { role?: unknown; text?: unknown }[]
): string[] {
  return turns.flatMap((turn) =>
    turn.role === "user" && typeof turn.text === "string" ? [turn.text] : []
  );
}

export function latestUserText(
  turns: { role?: unknown; text?: unknown }[]
): string {
  return userTurns(turns).at(-1) ?? "";
}

export function turnsStopCallingIntent(
  turns: { role?: unknown; text?: unknown }[]
): StopCallingIntent {
  let intent: StopCallingIntent = "none";
  for (const text of userTurns(turns)) {
    const next = stopCallingIntent(text);
    if (next === "stop") {
      return "stop";
    }
    if (next === "confirm") {
      intent = "confirm";
    }
  }
  return intent;
}

export function turnsAskToStopCalling(
  turns: { role?: unknown; text?: unknown }[]
): boolean {
  return turnsStopCallingIntent(turns) === "stop";
}
