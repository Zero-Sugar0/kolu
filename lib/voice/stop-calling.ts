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
  "unsubscribe",
  "opt out",
  "opt-out",
] as const;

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

const CALLER = /\b(?:me|us|my|this number)\b/i;
const TIME =
  /\b(?:tomorrow|today|tonight|later|back|until|before|after|at night|this week|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const EXCLUSION =
  /\b(?:call(?:ing)? it|call(?:ing)? that|call me (?:a |an )?(?:names|liar|stupid|idiot|problem)|calling me (?:names|a liar|stupid))\b/i;
const NEGATED =
  /\b(?:didn't|did not|never|don't|do not)\s+(?:say|said|ask|asked|mean|meant)\b/i;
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

function clauses(text: string): string[] {
  return normalizeSpeech(text)
    .split(/(?<=[.!?])\s+|;\s+|,\s*but\s+|\s+but\s+|\s+and\s+/i)
    .map((part) => part.replace(/[.!?]+$/g, "").trim())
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

function downgraded(text: string): boolean {
  return (
    TIME.test(text) ||
    EXCLUSION.test(text) ||
    NEGATED.test(text) ||
    QUOTED.test(text)
  );
}

function unambiguousPermanentStop(text: string): boolean {
  if (!CALLER.test(text) && !/\b(?:calls|calling|number|again)\b/i.test(text)) {
    return false;
  }
  return (
    /\b(?:stop|quit)\s+(?:calling|phoning|contacting|ringing|texting)\b/i.test(
      text
    ) ||
    /\b(?:don't|dont|do not|never)(?:\s+you)?(?:\s+ever)?\s+(?:call|phone|ring|contact|text|reach)\b/i.test(
      text
    ) ||
    /\bdon't want you to call\b/i.test(text) ||
    /\bno more calls\b/i.test(text) ||
    /\bremove my number\b/i.test(text) ||
    /\b(?:unsubscribe|opt(?: me)? out|opt-out|remove me from)\b.{0,24}\b(?:calls|list|number)\b/i.test(
      text
    )
  );
}

function classifyClause(text: string): StopCallingIntent {
  const near = cueNearContact(text);
  if (!near) {
    if (
      /\bremove me\b/i.test(text) &&
      !/\bmeeting|invite|speaker\b/i.test(text)
    ) {
      return "confirm";
    }
    return "none";
  }
  // A cue near a contact word is never none. Downgrades can only reach confirm.
  if (downgraded(text) || !unambiguousPermanentStop(text)) {
    return "confirm";
  }
  return "stop";
}

export function stopCallingIntent(text: string): StopCallingIntent {
  const parts = clauses(text);
  if (parts.length === 0) {
    return "none";
  }
  let intent: StopCallingIntent = "none";
  for (const part of parts) {
    const next = classifyClause(part);
    if (next === "stop") {
      return "stop";
    }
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
