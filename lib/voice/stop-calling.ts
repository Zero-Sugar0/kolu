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

const QUOTED =
  /"[^"]{0,80}(?:stop calling|don't call|do not call|never call|unsubscribe|opt[- ]?out)[^"]{0,80}"/i;
const NEGATED =
  /\b(?:i\s+)?(?:didn't|did not|never|don't|do not)\s+(?:say|said|ask|asked|mean|meant)\b.{0,40}\b(?:stop calling|stop contacting|don't call|do not call|never call)\b/i;

const TEMPORARY =
  /\b(?:stop calling|don't call|do not call|dont call|never call|no more calls|quit calling|stop phoning)\b.{0,32}\b(?:tomorrow|today|tonight|later|back|until|at night|this week|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;

// Only unambiguous permanent requests are a clear stop.
const CLEAR_STOP = [
  /\bstop calling(?: me| us| this number)?(?: again| now| please| anymore)?\b(?!\s+it\b)/i,
  /\bquit calling(?: me| us)?\b/i,
  /\bstop phoning(?: me| us)?\b/i,
  /\b(?:please\s+)?(?:don't|do not|dont)(?: you)?(?: ever)? call (?:me|us|this number)(?: again)?\b/i,
  /\bnever call(?: me| us| this number)?(?: again)?\b/i,
  /\bi don't want you to call (?:me|us) again\b/i,
  /\bno more calls(?: please)?\b/i,
  /\bremove my number\b/i,
  /\b(?:stop|do not|don't|dont) contacting (?:me|us)\b/i,
  /\bdo not contact (?:me|us)\b/i,
  /\bremove me from (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\btake me off (?:your |the )?(?:call |calling |contact )?list\b/i,
  /\bunsubscribe(?: me)? from (?:your |the )?calls\b/i,
  /\b(?:opt(?: me)? out|opt-out)(?: of)?(?: your| the)? calls\b/i,
  /\bremove me from (?:your |the )?calls\b/i,
];

const PLAUSIBLE_STOP =
  /\b(?:don't call|do not call|dont call|never call|stop calling|quit calling|stop phoning|remove me|remove my|take me off|unsubscribe|opt[- ]?out|no more calls|don't contact|do not contact|stop contacting)\b/i;

const INSULT = /\bcalling me (?:names|a liar|stupid)\b/i;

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

export function stopCallingIntent(text: string): StopCallingIntent {
  const value = normalizeSpeech(text).replace(/[.!?]+$/g, "");
  if (!value) {
    return "none";
  }
  if (QUOTED.test(value) || NEGATED.test(value)) {
    return "none";
  }
  if (
    /\b(?:stop )?calling it\b/i.test(value) ||
    /\bdon't call it\b/i.test(value)
  ) {
    return "none";
  }
  if (
    (INSULT.test(value) || /\bcall me names\b/i.test(value)) &&
    !/\bnever call me again\b/i.test(value)
  ) {
    return "confirm";
  }
  if (TEMPORARY.test(value)) {
    return "confirm";
  }
  if (CLEAR_STOP.some((pattern) => pattern.test(value))) {
    return "stop";
  }
  if (
    /\btake me off speaker\b/i.test(value) ||
    /\bremove me from (?:the )?(?:tuesday|monday|wednesday|thursday|friday|saturday|sunday|meeting|invite)\b/i.test(
      value
    )
  ) {
    return "none";
  }
  if (PLAUSIBLE_STOP.test(value)) {
    return "confirm";
  }
  return "none";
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
